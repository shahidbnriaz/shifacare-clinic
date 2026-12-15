import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

// Built-in SQLite (no native build needed). File: backend/app.db (git-ignored)
export const db = new DatabaseSync(fileURLToPath(new URL('../app.db', import.meta.url)));
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);
// Add problem-specific tables here once the problem statement is announced.
