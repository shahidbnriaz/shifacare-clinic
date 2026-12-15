import express from 'express';
import cors from 'cors';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { db, resetDemo } from './db.js';
import { CLINIC } from './config.js';
import { authRouter, requireAuth, requireRole } from './auth.js';
import * as clinic from './clinic.js';
import { runAssistant, saveMessage, chatHistory, isEmergency, EMERGENCY_TEXT } from './assistant.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (req, res) => res.json({ ok: true, aiKey: Boolean(process.env.OPENROUTER_API_KEY) }));
app.get('/api/config', (req, res) => res.json({
  clinicName: CLINIC.name, city: CLINIC.city, today: CLINIC.today, nowTime: CLINIC.nowTime, timezone: CLINIC.timezone,
  todayLabel: clinic.shortDate(CLINIC.today) + ' ' + CLINIC.today.slice(0, 4),
}));
app.use('/api/auth', authRouter);

app.get('/api/doctors', requireAuth, (req, res) => res.json(clinic.listDoctors().map((d) => ({ ...d, hours: clinic.hoursText(d) }))));

// ---------- patient ----------
app.get('/api/appointments/mine', requireAuth, requireRole('patient'), (req, res) => res.json(clinic.myAppointments(req.user.id)));

app.get('/api/chat', requireAuth, requireRole('patient'), (req, res) => res.json(chatHistory(req.user.id)));
app.delete('/api/chat', requireAuth, requireRole('patient'), (req, res) => {
  db.prepare("UPDATE pending_actions SET status = 'CANCELLED', resolved_at = CURRENT_TIMESTAMP WHERE user_id = ? AND status = 'PENDING'").run(req.user.id);
  db.prepare('DELETE FROM chat_messages WHERE user_id = ?').run(req.user.id);
  res.json({ ok: true });
});

// Streams NDJSON events: progress lines while the assistant works, then the final message.
app.post('/api/chat', requireAuth, requireRole('patient'), async (req, res) => {
  const text = String(req.body?.text || '').trim().slice(0, 1000);
  if (!text) return res.status(400).json({ error: 'Please type a message.' });
  res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();
  const send = (o) => res.write(JSON.stringify(o) + '\n');

  const userMsg = saveMessage(req.user.id, 'user', text, null, text);
  send({ type: 'user', message: userMsg });
  try {
    if (isEmergency(text)) {
      send({ type: 'message', message: saveMessage(req.user.id, 'assistant', EMERGENCY_TEXT, { kind: 'emergency' }, EMERGENCY_TEXT) });
      send({ type: 'done', changed: false });
    } else {
      const r = await runAssistant(req.user, userMsg.id, text, (p) => send({ type: 'progress', text: p }));
      send({ type: 'message', message: r.message });
      send({ type: 'done', changed: r.changed });
    }
  } catch (e) {
    console.error('Assistant error:', e.message);
    const m = saveMessage(req.user.id, 'assistant',
      `Sorry, the AI assistant is not responding right now (${e.message}). Nothing was changed. Please try again in a moment.`, { kind: 'error' }, null);
    send({ type: 'message', message: m });
    send({ type: 'done', changed: false });
  }
  res.end();
});

app.post('/api/chat/actions/:id/confirm', requireAuth, requireRole('patient'), (req, res) => {
  const r = clinic.confirmAction(req.user, req.params.id);
  const meta = r.ok ? { kind: 'success' } : { kind: 'error', ...(r.alternatives?.length ? { alternatives: r.alternatives } : {}) };
  const llm = r.ok ? `[Patient pressed Confirm. Saved: ${r.message}]` : `[Patient pressed Confirm but it failed: ${r.message}]`;
  res.json({ ok: r.ok, status: clinic.actionStatus(Number(req.params.id)), message: saveMessage(req.user.id, 'assistant', r.message, meta, llm) });
});
app.post('/api/chat/actions/:id/cancel', requireAuth, requireRole('patient'), (req, res) => {
  const r = clinic.cancelAction(req.user, req.params.id);
  const msg = r.ok ? r.message : r.message;
  res.json({ ok: r.ok, status: clinic.actionStatus(Number(req.params.id)), message: saveMessage(req.user.id, 'assistant', msg, { kind: 'info' }, `[Patient pressed Cancel. ${msg}]`) });
});

// ---------- reception / doctor ----------
function historyText(h) {
  const by = h.by_role === 'system' ? 'demo seed' : h.by_role === 'patient' ? `patient (${h.by_name})` : h.by_role;
  const s = (d, t) => `${clinic.shortDate(d)} ${t}`;
  if (h.action === 'BOOKED') return `Booked for ${s(h.new_date, h.new_time)} by ${by}`;
  if (h.action === 'RESCHEDULED') return `Rescheduled from ${s(h.old_date, h.old_time)} to ${s(h.new_date, h.new_time)} by ${by}`;
  return `Cancelled (was ${s(h.old_date, h.old_time)}) by ${by}`;
}
const historyRows = (where = '', params = []) => db.prepare(`
  SELECT c.*, u.name AS by_name, p.name AS patient_name, d.name AS doctor_name FROM change_log c
  LEFT JOIN users u ON u.id = c.by_user_id
  JOIN appointments a ON a.id = c.appointment_id JOIN users p ON p.id = a.patient_id JOIN doctors d ON d.id = a.doctor_id
  ${where} ORDER BY c.id DESC`).all(...params).map((h) => ({ id: h.id, appointment_id: h.appointment_id, action: h.action, text: historyText(h), at: h.at, patient: h.patient_name, doctor: h.doctor_name }));

app.get('/api/appointments', requireAuth, requireRole('reception', 'doctor'), (req, res) => {
  const where = [], params = [];
  const doctorId = req.user.role === 'doctor' ? req.user.doctor_id : req.query.doctor_id;
  if (doctorId) { where.push('a.doctor_id = ?'); params.push(Number(doctorId)); }
  if (req.query.date) { where.push('a.date = ?'); params.push(String(req.query.date)); }
  if (req.query.status) { where.push('a.status = ?'); params.push(String(req.query.status)); }
  const rows = db.prepare(`
    SELECT a.id, a.date, a.time, a.status, a.reason, a.updated_at, a.doctor_id, d.name AS doctor_name, d.speciality, p.name AS patient_name, p.email AS patient_email
    FROM appointments a JOIN doctors d ON d.id = a.doctor_id JOIN users p ON p.id = a.patient_id
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY a.date, a.time, d.id`).all(...params);
  const hist = historyRows();
  res.json(rows.map((r) => ({ ...r, history: hist.filter((h) => h.appointment_id === r.id).reverse() })));
});

app.get('/api/changes', requireAuth, requireRole('reception', 'doctor'), (req, res) => {
  const rows = req.user.role === 'doctor' ? historyRows('WHERE a.doctor_id = ?', [req.user.doctor_id]) : historyRows();
  res.json(rows.slice(0, 50));
});

// Day schedule grid: every slot of every doctor working that day, free or booked.
app.get('/api/schedule', requireAuth, requireRole('reception', 'doctor'), (req, res) => {
  const date = clinic.isDate(req.query.date) ? req.query.date : CLINIC.today;
  const wd = clinic.weekdayOf(date);
  const docs = clinic.listDoctors().filter((d) => req.user.role !== 'doctor' || d.id === req.user.doctor_id);
  res.json({
    date, label: clinic.longDate(date), closed: wd === 0 || wd === 6,
    doctors: docs.map((d) => ({
      id: d.id, name: d.name, speciality: d.speciality, working: d.days.includes(wd), hours: clinic.hoursText(d),
      slots: d.days.includes(wd) ? clinic.slotTimes(d).map((t) => {
        const a = db.prepare("SELECT a.id, p.name AS patient FROM appointments a JOIN users p ON p.id = a.patient_id WHERE a.doctor_id = ? AND a.date = ? AND a.time = ? AND a.status = 'BOOKED'").get(d.id, date, t);
        return { time: t, past: clinic.isPast(date, t), appointment_id: a?.id || null, patient: a?.patient || null };
      }) : [],
    })),
  });
});

app.post('/api/admin/reset', requireAuth, requireRole('reception'), (req, res) => {
  resetDemo();
  res.json({ ok: true, message: 'Demo data restored: 3 seed appointments, all chats and history cleared.' });
});

// ---------- serve the built frontend in production ----------
const dist = fileURLToPath(new URL('../../frontend/dist', import.meta.url));
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (req, res) => res.sendFile(`${dist}/index.html`));
}

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Server error' });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`ShifaCare API on http://localhost:${PORT} (clinic date ${CLINIC.today} ${CLINIC.nowTime})`));
