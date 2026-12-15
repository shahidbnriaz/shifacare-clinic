// Database: libSQL. Locally a SQLite file (backend/app.db); on Vercel a hosted Turso database
// (TURSO_DATABASE_URL + TURSO_AUTH_TOKEN), so data survives across serverless instances.
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';

const url = process.env.TURSO_DATABASE_URL
  || (process.env.VERCEL ? null : 'file:' + fileURLToPath(new URL('../app.db', import.meta.url)).replace(/\\/g, '/'));
if (!url) throw new Error('TURSO_DATABASE_URL is not set');
// remote (Turso) uses the pure-HTTP client: no native modules needed on Vercel
const { createClient } = url.startsWith('file:') ? await import('@libsql/client') : await import('@libsql/client/web');
const client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });

const clean = (args) => args.map((a) => (a === undefined ? null : a));
const toObj = (r) => r.rows.map((row) => Object.fromEntries(r.columns.map((c, i) => [c, row[i]])));

export const db = {
  async all(sql, ...args) { return toObj(await client.execute({ sql, args: clean(args) })); },
  async get(sql, ...args) { return (await db.all(sql, ...args))[0]; },
  async run(sql, ...args) {
    const r = await client.execute({ sql, args: clean(args) });
    return { changes: r.rowsAffected, lastInsertRowid: Number(r.lastInsertRowid ?? 0) };
  },
  // Runs statements atomically (all or nothing). Each item: [sql, ...args]
  async batch(stmts) {
    const rs = await client.batch(stmts.map(([sql, ...args]) => ({ sql, args: clean(args) })), 'write');
    return rs.map((r) => ({ changes: r.rowsAffected, lastInsertRowid: Number(r.lastInsertRowid ?? 0) }));
  },
};

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS doctors (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, short_name TEXT NOT NULL, speciality TEXT NOT NULL,
    days TEXT NOT NULL, start_time TEXT NOT NULL, end_time TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('patient','reception','doctor')), doctor_id INTEGER REFERENCES doctors(id)
  );
  CREATE TABLE IF NOT EXISTS appointments (
    id INTEGER PRIMARY KEY AUTOINCREMENT, doctor_id INTEGER NOT NULL REFERENCES doctors(id), patient_id INTEGER NOT NULL REFERENCES users(id),
    date TEXT NOT NULL, time TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'BOOKED' CHECK (status IN ('BOOKED','CANCELLED')),
    reason TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE UNIQUE INDEX IF NOT EXISTS uniq_doctor_slot ON appointments(doctor_id, date, time) WHERE status = 'BOOKED';
  CREATE TABLE IF NOT EXISTS change_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT, appointment_id INTEGER NOT NULL, action TEXT NOT NULL,
    old_date TEXT, old_time TEXT, new_date TEXT, new_time TEXT, by_user_id INTEGER, by_role TEXT, at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, role TEXT NOT NULL, text TEXT NOT NULL,
    meta TEXT, llm TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS pending_actions (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, turn_id INTEGER NOT NULL, type TEXT NOT NULL,
    payload TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'PENDING', created_at TEXT DEFAULT CURRENT_TIMESTAMP, resolved_at TEXT
  );
`;

const DEMO_PASSWORD = 'Demo123!';
const DOCTORS = [
  { id: 1, name: 'Dr. Nadia Rehman', short_name: 'Dr. Nadia', speciality: 'General Physician', days: '1,2,3,4,5', start_time: '10:00', end_time: '13:00', email: 'nadia@shifacare.example' },
  { id: 2, name: 'Dr. Kashif Mir', short_name: 'Dr. Kashif', speciality: 'Dentist', days: '1,3,5', start_time: '15:00', end_time: '18:00', email: 'kashif@shifacare.example' },
  { id: 3, name: 'Dr. Amna Farooq', short_name: 'Dr. Amna', speciality: 'Paediatrician (children)', days: '2,4', start_time: '11:00', end_time: '14:00', email: 'amna@shifacare.example' },
];
const USERS = [
  { name: 'Reception', email: 'reception@shifacare.example', role: 'reception' },
  { name: 'Bilal Hassan', email: 'bilal@shifacare.example', role: 'patient' },
  { name: 'Usama Tariq', email: 'usama@shifacare.example', role: 'patient' },
  { name: 'Rabia Anwar', email: 'rabia@shifacare.example', role: 'patient' },
  { name: 'Hira Siddiqui', email: 'hira@shifacare.example', role: 'patient' },
];
const SEED_APPOINTMENTS = [
  { email: 'bilal@shifacare.example', doctor_id: 1, date: '2026-12-17', time: '11:00', reason: 'General check-up' },
  { email: 'usama@shifacare.example', doctor_id: 2, date: '2026-12-16', time: '16:00', reason: 'Dental check-up' },
  { email: 'rabia@shifacare.example', doctor_id: 3, date: '2026-12-17', time: '11:00', reason: 'For her child' },
];

async function seedBase() {
  const hash = bcrypt.hashSync(DEMO_PASSWORD, 10);
  await db.batch([
    ...DOCTORS.map((d) => ['INSERT OR REPLACE INTO doctors (id, name, short_name, speciality, days, start_time, end_time) VALUES (?, ?, ?, ?, ?, ?, ?)',
      d.id, d.name, d.short_name, d.speciality, d.days, d.start_time, d.end_time]),
    ...USERS.map((u) => ['INSERT OR IGNORE INTO users (name, email, password_hash, role, doctor_id) VALUES (?, ?, ?, ?, NULL)', u.name, u.email, hash, u.role]),
    ...DOCTORS.map((d) => ["INSERT OR IGNORE INTO users (name, email, password_hash, role, doctor_id) VALUES (?, ?, ?, 'doctor', ?)", d.name, d.email, hash, d.id]),
  ]);
}

// Deletes all appointments, history and chats, and restores exactly the seed appointments (one atomic batch).
export async function resetDemo() {
  await db.batch([
    ['DELETE FROM appointments'], ['DELETE FROM change_log'], ['DELETE FROM chat_messages'], ['DELETE FROM pending_actions'],
    ["DELETE FROM sqlite_sequence WHERE name IN ('appointments','change_log','chat_messages','pending_actions')"],
    ...SEED_APPOINTMENTS.flatMap((a) => [
      ["INSERT INTO appointments (doctor_id, patient_id, date, time, status, reason) SELECT ?, id, ?, ?, 'BOOKED', ? FROM users WHERE email = ?",
        a.doctor_id, a.date, a.time, a.reason, a.email],
      ["INSERT INTO change_log (appointment_id, action, new_date, new_time, by_role) VALUES ((SELECT MAX(id) FROM appointments), 'BOOKED', ?, ?, 'system')",
        a.date, a.time],
    ]),
  ]);
}

async function init() {
  await client.executeMultiple(SCHEMA);
  const n = await db.get('SELECT COUNT(*) AS n FROM users');
  if (!n.n) {
    await seedBase();
    try { await resetDemo(); } catch (e) { console.error('Seed skipped:', e.message); }
    console.log('Database seeded with demo data');
  }
}

let readyPromise;
export const ready = () => (readyPromise ??= init().catch((e) => { readyPromise = null; throw e; }));
