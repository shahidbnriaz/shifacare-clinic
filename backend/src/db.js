import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';

const DB_PATH = process.env.DB_PATH || fileURLToPath(new URL('../app.db', import.meta.url));
export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');

db.exec(`
  CREATE TABLE IF NOT EXISTS doctors (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    short_name TEXT NOT NULL,
    speciality TEXT NOT NULL,
    days TEXT NOT NULL,            -- weekday numbers, 0=Sun .. 6=Sat, e.g. "1,3,5"
    start_time TEXT NOT NULL,      -- "10:00"
    end_time TEXT NOT NULL         -- "13:00" (closing; last slot starts 30 min before)
  );
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('patient','reception','doctor')),
    doctor_id INTEGER REFERENCES doctors(id)
  );
  CREATE TABLE IF NOT EXISTS appointments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    doctor_id INTEGER NOT NULL REFERENCES doctors(id),
    patient_id INTEGER NOT NULL REFERENCES users(id),
    date TEXT NOT NULL,            -- "2026-12-17"
    time TEXT NOT NULL,            -- "11:00"
    status TEXT NOT NULL DEFAULT 'BOOKED' CHECK (status IN ('BOOKED','CANCELLED')),
    reason TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  -- A doctor can never hold two BOOKED appointments in the same slot (even with simultaneous confirms).
  CREATE UNIQUE INDEX IF NOT EXISTS uniq_doctor_slot ON appointments(doctor_id, date, time) WHERE status = 'BOOKED';
  CREATE TABLE IF NOT EXISTS change_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    appointment_id INTEGER NOT NULL,
    action TEXT NOT NULL,          -- BOOKED | RESCHEDULED | CANCELLED
    old_date TEXT, old_time TEXT, new_date TEXT, new_time TEXT,
    by_user_id INTEGER,
    by_role TEXT,                  -- patient | reception | system
    at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    role TEXT NOT NULL,            -- user | assistant
    text TEXT NOT NULL,
    meta TEXT,                     -- JSON: { card, alternatives, kind }
    llm TEXT,                      -- what the AI sees in history (null = hidden from AI)
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS pending_actions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    turn_id INTEGER NOT NULL,      -- chat message id of the request that created it
    type TEXT NOT NULL,            -- BOOK | RESCHEDULE | CANCEL
    payload TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'PENDING',  -- PENDING | CONFIRMED | CANCELLED | SUPERSEDED | FAILED
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    resolved_at TEXT
  );
`);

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

function seedBase() {
  const hash = bcrypt.hashSync(DEMO_PASSWORD, 10);
  const insDoc = db.prepare('INSERT OR REPLACE INTO doctors (id, name, short_name, speciality, days, start_time, end_time) VALUES (?, ?, ?, ?, ?, ?, ?)');
  const insUser = db.prepare('INSERT OR IGNORE INTO users (name, email, password_hash, role, doctor_id) VALUES (?, ?, ?, ?, ?)');
  for (const d of DOCTORS) insDoc.run(d.id, d.name, d.short_name, d.speciality, d.days, d.start_time, d.end_time);
  for (const u of USERS) insUser.run(u.name, u.email, hash, u.role, null);
  for (const d of DOCTORS) insUser.run(d.name, d.email, hash, 'doctor', d.id);
}

// Deletes all appointments, history and chats, and restores exactly the seed appointments.
export function resetDemo() {
  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec(`DELETE FROM appointments; DELETE FROM change_log; DELETE FROM chat_messages; DELETE FROM pending_actions;
             DELETE FROM sqlite_sequence WHERE name IN ('appointments','change_log','chat_messages','pending_actions');`);
    const ins = db.prepare("INSERT INTO appointments (doctor_id, patient_id, date, time, status, reason) VALUES (?, ?, ?, ?, 'BOOKED', ?)");
    const log = db.prepare("INSERT INTO change_log (appointment_id, action, new_date, new_time, by_role) VALUES (?, 'BOOKED', ?, ?, 'system')");
    for (const a of SEED_APPOINTMENTS) {
      const patient = db.prepare('SELECT id FROM users WHERE email = ?').get(a.email);
      const r = ins.run(a.doctor_id, patient.id, a.date, a.time, a.reason);
      log.run(Number(r.lastInsertRowid), a.date, a.time);
    }
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

if (!db.prepare('SELECT COUNT(*) AS n FROM users').get().n) {
  seedBase();
  resetDemo();
  console.log('Database seeded with demo data');
}
