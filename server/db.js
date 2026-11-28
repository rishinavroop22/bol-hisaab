import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT,
  lang TEXT NOT NULL DEFAULT 'hi',
  state TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS employers (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  name_key TEXT NOT NULL,
  color TEXT NOT NULL,
  daily_wage INTEGER,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS entries (
  id INTEGER PRIMARY KEY,
  employer_id INTEGER NOT NULL REFERENCES employers(id),
  type TEXT NOT NULL,                       -- 'work' | 'payment' | 'advance' | 'void'
  work_date TEXT NOT NULL,
  day_fraction REAL,
  amount_due INTEGER NOT NULL DEFAULT 0,
  amount_paid INTEGER NOT NULL DEFAULT 0,
  amount_advance INTEGER NOT NULL DEFAULT 0,
  transcript TEXT NOT NULL,
  created_at TEXT NOT NULL,
  deleted_at TEXT,                          -- soft delete (undo); not part of the hash
  voids_id INTEGER,                         -- for 'void' records: the entry they cancel
  client_id TEXT UNIQUE,                    -- de-duplicates offline retries
  prev_hash TEXT NOT NULL,
  hash TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_entries_employer ON entries(employer_id, work_date);

CREATE TABLE IF NOT EXISTS statements (
  code TEXT PRIMARY KEY,
  employer_id INTEGER NOT NULL,
  from_date TEXT,
  to_date TEXT,
  snapshot_json TEXT NOT NULL,
  head_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS statement_responses (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL REFERENCES statements(code),
  response TEXT NOT NULL,                   -- 'confirm' | 'dispute'
  note TEXT,
  created_at TEXT NOT NULL
);
`;

export function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  if (file !== ':memory:') db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(SCHEMA);
  return db;
}

export const now = () => new Date().toISOString();

export const COLORS = ['#E8590C', '#1971C2', '#2F9E44', '#9C36B5', '#C2255C', '#0C8599', '#E67700', '#5F3DC4', '#66A80F', '#D6336C'];

export function getProfile(db) {
  return db.prepare('SELECT name, lang, state, created_at FROM profile WHERE id = 1').get() || null;
}
