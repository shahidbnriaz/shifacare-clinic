// All scheduling rules live here. The AI never decides availability: it calls these functions.
import { db } from './db.js';
import { CLINIC } from './config.js';

export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// ---------- date / time helpers (clinic-local strings, no timezone maths needed) ----------
export function parseDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? dt : null;
}
export const isDate = (s) => Boolean(parseDate(s));
export function addDays(s, n) {
  const d = parseDate(s);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const weekdayOf = (s) => parseDate(s).getUTCDay();
export function longDate(s) {
  const d = parseDate(s);
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
export function shortDate(s) {
  const d = parseDate(s);
  return `${DAYS[d.getUTCDay()].slice(0, 3)} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()].slice(0, 3)}`;
}
export const dayMonth = (s) => { const d = parseDate(s); return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };
export const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const fromMin = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export function normTime(t) {
  const m = String(t ?? '').trim().match(/^(\d{1,2})(?::(\d{2}))?$/);
  if (!m) return null;
  const h = Number(m[1]), mi = Number(m[2] ?? 0);
  return h > 23 || mi > 59 ? null : fromMin(h * 60 + mi);
}
export const slot = (date, time) => ({ date, time, label: `${longDate(date)} at ${time}`, short: `${shortDate(date)} ${time}` });

// ---------- doctors ----------
const toDoctor = (r) => ({ ...r, days: r.days.split(',').map(Number) });
export const listDoctors = () => db.prepare('SELECT * FROM doctors ORDER BY id').all().map(toDoctor);
export const getDoctor = (id) => { const r = db.prepare('SELECT * FROM doctors WHERE id = ?').get(Number(id) || 0); return r ? toDoctor(r) : null; };
export function slotTimes(d) {
  const out = [];
  for (let m = toMin(d.start_time); m + 30 <= toMin(d.end_time); m += 30) out.push(fromMin(m));
  return out;
}
export const workDays = (d) => d.days.map((i) => DAYS[i]).join(', ');
export const hoursText = (d) => `${workDays(d)}, ${d.start_time}–${d.end_time} (last appointment ${slotTimes(d).at(-1)})`;

// ---------- availability ----------
export const isPast = (date, time) => date < CLINIC.today || (date === CLINIC.today && time <= CLINIC.nowTime);
const takenStmt = db.prepare("SELECT id FROM appointments WHERE doctor_id = ? AND date = ? AND time = ? AND status = 'BOOKED' AND id != ?");
const clashStmt = db.prepare("SELECT id FROM appointments WHERE patient_id = ? AND date = ? AND time = ? AND status = 'BOOKED' AND id != ?");
export const isTaken = (doctorId, date, time, ignoreId = 0) => Boolean(takenStmt.get(doctorId, date, time, ignoreId));
const patientClash = (patientId, date, time, ignoreId = 0) => Boolean(clashStmt.get(patientId, date, time, ignoreId));

const fail = (code, message) => ({ ok: false, code, message });

// Every rule the clinic has. Used when proposing AND again when saving.
export function checkSlot(doctorId, date, time, { ignoreId = 0, patientId = null } = {}) {
  const d = getDoctor(doctorId);
  if (!d) return fail('BAD_DOCTOR', 'Unknown doctor.');
  if (!isDate(date)) return fail('BAD_DATE', `"${date}" is not a valid date.`);
  const t = normTime(time);
  if (!t) return fail('BAD_TIME', `"${time}" is not a valid time.`);
  const wd = weekdayOf(date);
  if (date < CLINIC.today) return fail('PAST', `${longDate(date)} is in the past (today is ${longDate(CLINIC.today)}).`);
  if (wd === 0 || wd === 6) return fail('CLINIC_CLOSED', `The clinic is closed on ${DAYS[wd]}s (${longDate(date)}). We are open Monday to Friday.`);
  if (!d.days.includes(wd)) return fail('DOCTOR_OFF', `${d.name} does not work on ${DAYS[wd]}s. ${d.name} works ${hoursText(d)}.`);
  if (toMin(t) % 30) return fail('NOT_SLOT', `Appointments are 30 minutes and start on the hour or half hour (e.g. ${d.start_time}, ${fromMin(toMin(d.start_time) + 30)}).`);
  if (!slotTimes(d).includes(t)) return fail('OUTSIDE_HOURS', `${t} is outside ${d.name}'s working hours on ${DAYS[wd]} (${d.start_time}–${d.end_time}, last appointment ${slotTimes(d).at(-1)}).`);
  if (isPast(date, t)) return fail('PAST', `${longDate(date)} at ${t} has already passed (clinic time is ${CLINIC.nowTime}).`);
  if (isTaken(d.id, date, t, ignoreId)) return fail('TAKEN', `${d.name} is already booked on ${longDate(date)} at ${t}.`);
  if (patientId && patientClash(patientId, date, t, ignoreId)) return fail('PATIENT_CLASH', `You already have another appointment on ${longDate(date)} at ${t}.`);
  return { ok: true, doctor: d, date, time: t };
}

export function freeSlots(doctorId, date, { ignoreId = 0, patientId = null } = {}) {
  const d = getDoctor(doctorId);
  if (!d || !isDate(date)) return [];
  if (!d.days.includes(weekdayOf(date))) return [];
  return slotTimes(d).filter((t) => !isPast(date, t) && !isTaken(d.id, date, t, ignoreId) && !(patientId && patientClash(patientId, date, t, ignoreId)));
}

// Nearest real free slots: up to 3 on the requested day (closest to the asked time), then the next working days.
export function alternatives(doctorId, date, time, { ignoreId = 0, patientId = null, max = 4 } = {}) {
  const target = toMin(normTime(time) ?? '12:00');
  const start = isDate(date) && date > CLINIC.today ? date : CLINIC.today;
  const out = [];
  for (let i = 0; i < 28 && out.length < max; i++) {
    const ds = addDays(start, i);
    const free = freeSlots(doctorId, ds, { ignoreId, patientId })
      .sort((a, b) => Math.abs(toMin(a) - target) - Math.abs(toMin(b) - target));
    const take = ds === date ? 3 : out.length ? 1 : 2;
    for (const t of free.slice(0, take)) if (out.length < max) out.push(slot(ds, t));
  }
  return out.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}

// ---------- appointments ----------
export function myAppointments(patientId) {
  return db.prepare(`
    SELECT a.id, a.date, a.time, a.status, a.reason, a.doctor_id, d.name AS doctor_name, d.speciality
    FROM appointments a JOIN doctors d ON d.id = a.doctor_id
    WHERE a.patient_id = ? ORDER BY a.status = 'CANCELLED', a.date, a.time`).all(patientId);
}
const ownBooked = (patientId, id) => db.prepare(`
  SELECT a.*, d.name AS doctor_name, d.short_name, d.speciality FROM appointments a JOIN doctors d ON d.id = a.doctor_id
  WHERE a.id = ? AND a.patient_id = ? AND a.status = 'BOOKED'`).get(Number(id) || 0, patientId);

// ---------- proposals (nothing is saved until the patient confirms) ----------
function createPending(userId, turnId, type, payload) {
  db.prepare("UPDATE pending_actions SET status = 'SUPERSEDED', resolved_at = CURRENT_TIMESTAMP WHERE user_id = ? AND status = 'PENDING'").run(userId);
  const r = db.prepare('INSERT INTO pending_actions (user_id, turn_id, type, payload) VALUES (?, ?, ?, ?)').run(userId, turnId, type, JSON.stringify(payload));
  return Number(r.lastInsertRowid);
}

export function buildCard(id, type, p, status = 'PENDING') {
  const doc = getDoctor(p.doctor_id);
  const card = { action_id: id, type, status, doctor: { name: doc.name, speciality: doc.speciality } };
  if (type === 'BOOK') {
    card.new = slot(p.date, p.time);
    card.question = `Book ${doc.name} (${doc.speciality}) on ${card.new.label}?`;
  } else if (type === 'RESCHEDULE') {
    card.old = slot(p.old_date, p.old_time);
    card.new = slot(p.date, p.time);
    card.question = `${p.time} on ${shortDate(p.date)} is free. Move your appointment from ${card.old.short} to ${card.new.short}?`;
  } else {
    card.old = slot(p.old_date, p.old_time);
    card.question = `Cancel your appointment with ${doc.name} on ${card.old.label}?`;
  }
  return card;
}

const altCodes = new Set(['TAKEN', 'CLINIC_CLOSED', 'DOCTOR_OFF', 'OUTSIDE_HOURS', 'NOT_SLOT', 'PAST', 'PATIENT_CLASH']);

export function proposeBooking(user, turnId, { doctor_id, date, time, reason }) {
  const c = checkSlot(doctor_id, date, time, { patientId: user.id });
  if (!c.ok) return { ...c, alternatives: altCodes.has(c.code) ? alternatives(doctor_id, date, time, { patientId: user.id }) : [] };
  const payload = { doctor_id: c.doctor.id, date: c.date, time: c.time, reason: reason || null };
  const id = createPending(user.id, turnId, 'BOOK', payload);
  return { ok: true, action_id: id, card: buildCard(id, 'BOOK', payload) };
}

export function proposeReschedule(user, turnId, { appointment_id, new_date, new_time }) {
  const a = ownBooked(user.id, appointment_id);
  if (!a) return fail('NOT_FOUND', 'No active appointment with that id belongs to this patient.');
  const c = checkSlot(a.doctor_id, new_date, new_time, { ignoreId: a.id, patientId: user.id });
  if (c.ok && c.date === a.date && c.time === a.time) return fail('SAME_SLOT', `The appointment is already on ${longDate(a.date)} at ${a.time}.`);
  if (!c.ok) return { ...c, alternatives: altCodes.has(c.code) ? alternatives(a.doctor_id, new_date, new_time, { ignoreId: a.id, patientId: user.id }) : [] };
  const payload = { appointment_id: a.id, doctor_id: a.doctor_id, old_date: a.date, old_time: a.time, date: c.date, time: c.time };
  const id = createPending(user.id, turnId, 'RESCHEDULE', payload);
  return { ok: true, action_id: id, card: buildCard(id, 'RESCHEDULE', payload) };
}

export function proposeCancel(user, turnId, { appointment_id }) {
  const a = ownBooked(user.id, appointment_id);
  if (!a) return fail('NOT_FOUND', 'No active appointment with that id belongs to this patient.');
  const payload = { appointment_id: a.id, doctor_id: a.doctor_id, old_date: a.date, old_time: a.time };
  const id = createPending(user.id, turnId, 'CANCEL', payload);
  return { ok: true, action_id: id, card: buildCard(id, 'CANCEL', payload) };
}

export const getPending = (userId) => db.prepare("SELECT * FROM pending_actions WHERE user_id = ? AND status = 'PENDING' ORDER BY id DESC LIMIT 1").get(userId);
export const actionStatus = (id) => db.prepare('SELECT status FROM pending_actions WHERE id = ?').get(id)?.status;

// ---------- execute (only called after the patient confirms) ----------
const logChange = db.prepare('INSERT INTO change_log (appointment_id, action, old_date, old_time, new_date, new_time, by_user_id, by_role) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
const resolve = (id, status) => db.prepare('UPDATE pending_actions SET status = ?, resolved_at = CURRENT_TIMESTAMP WHERE id = ?').run(status, id);

export function confirmAction(user, actionId) {
  const pa = db.prepare('SELECT * FROM pending_actions WHERE id = ? AND user_id = ?').get(Number(actionId) || 0, user.id);
  if (!pa) return fail('NOT_FOUND', 'That request was not found.');
  if (pa.status === 'CONFIRMED') return fail('ALREADY_DONE', 'This change was already confirmed.');
  if (pa.status !== 'PENDING') return fail('NOT_ACTIVE', 'This request is no longer active, so nothing was changed. Please ask again.');
  const p = JSON.parse(pa.payload);
  const doc = getDoctor(p.doctor_id);
  let failure = null, message;

  db.exec('BEGIN IMMEDIATE');
  try {
    if (pa.type === 'BOOK') {
      const c = checkSlot(p.doctor_id, p.date, p.time, { patientId: user.id });
      if (!c.ok) failure = c;
      else {
        const r = db.prepare("INSERT INTO appointments (doctor_id, patient_id, date, time, status, reason) VALUES (?, ?, ?, ?, 'BOOKED', ?)").run(p.doctor_id, user.id, p.date, p.time, p.reason);
        logChange.run(Number(r.lastInsertRowid), 'BOOKED', null, null, p.date, p.time, user.id, user.role);
        message = `Booked! Your appointment with ${doc.name} is on ${longDate(p.date)} at ${p.time}.`;
      }
    } else {
      const a = ownBooked(user.id, p.appointment_id);
      if (!a) failure = fail('NOT_FOUND', 'That appointment is no longer active.');
      else if (pa.type === 'RESCHEDULE') {
        const c = checkSlot(a.doctor_id, p.date, p.time, { ignoreId: a.id, patientId: user.id });
        if (!c.ok) failure = c;
        else {
          db.prepare('UPDATE appointments SET date = ?, time = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(p.date, p.time, a.id);
          logChange.run(a.id, 'RESCHEDULED', a.date, a.time, p.date, p.time, user.id, user.role);
          message = `Done! Your appointment with ${doc.name} has moved from ${longDate(a.date)} at ${a.time} to ${longDate(p.date)} at ${p.time}.`;
        }
      } else {
        db.prepare("UPDATE appointments SET status = 'CANCELLED', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(a.id);
        logChange.run(a.id, 'CANCELLED', a.date, a.time, null, null, user.id, user.role);
        message = `Cancelled. Your appointment with ${doc.name} on ${longDate(a.date)} at ${a.time} has been cancelled.`;
      }
    }
    if (failure) { db.exec('ROLLBACK'); }
    else { resolve(pa.id, 'CONFIRMED'); db.exec('COMMIT'); }
  } catch (e) {
    db.exec('ROLLBACK');
    if (!String(e.message).includes('UNIQUE')) throw e;
    failure = fail('TAKEN', `Sorry, ${doc.name}'s slot on ${longDate(p.date)} at ${p.time} was just taken by someone else.`);
  }

  if (failure) {
    resolve(pa.id, 'FAILED');
    const alts = altCodes.has(failure.code) && p.date
      ? alternatives(p.doctor_id, p.date, p.time, { ignoreId: p.appointment_id || 0, patientId: user.id }) : [];
    return { ...failure, message: `${failure.message} Nothing was changed.`, alternatives: alts };
  }
  return { ok: true, message, type: pa.type };
}

export function cancelAction(user, actionId) {
  const pa = db.prepare('SELECT * FROM pending_actions WHERE id = ? AND user_id = ?').get(Number(actionId) || 0, user.id);
  if (!pa) return fail('NOT_FOUND', 'That request was not found.');
  if (pa.status !== 'PENDING') return fail('NOT_ACTIVE', 'This request is no longer active.');
  resolve(pa.id, 'CANCELLED');
  return { ok: true, message: 'Okay, I have not changed anything. Your appointments stay as they were.' };
}
