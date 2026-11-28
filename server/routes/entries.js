import { Router } from 'express';
import { now, COLORS } from '../db.js';
import { appendEntry, voidEntry, verifyAll } from '../ledger/hashchain.js';
import { employerSummary } from '../ledger/balance.js';
import { tokenize } from '../nlu/normalize.js';
import { keyForName } from '../nlu/employers.js';

const TYPES = new Set(['work', 'payment', 'advance']);
const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s + 'T00:00:00Z'));
const money = (v) => {
  const n = Math.round(Number(v || 0));
  return Number.isFinite(n) && n >= 0 && n <= 10000000 ? n : null;
};

export function findOrCreateEmployer(db, { employer_id, employer_name }) {
  if (employer_id != null) {
    const e = db.prepare('SELECT * FROM employers WHERE id = ?').get(employer_id);
    if (e) return e;
  }
  const name = String(employer_name || '').trim().slice(0, 60);
  if (!name) return null;
  const key = keyForName(name, tokenize);
  const existing = db.prepare('SELECT * FROM employers WHERE name_key = ?').get(key);
  if (existing) return existing;
  const count = db.prepare('SELECT COUNT(*) AS c FROM employers').get().c;
  const info = db
    .prepare('INSERT INTO employers (name, name_key, color, daily_wage, created_at) VALUES (?, ?, ?, NULL, ?)')
    .run(name, key, COLORS[count % COLORS.length], now());
  return db.prepare('SELECT * FROM employers WHERE id = ?').get(info.lastInsertRowid);
}

/** Validate an entry payload. Returns { ok, value } or { ok: false, error }. */
export function validateEntry(b) {
  if (!TYPES.has(b.type)) return { ok: false, error: 'type must be work, payment or advance' };
  if (!isDate(b.work_date)) return { ok: false, error: 'work_date must be YYYY-MM-DD' };
  const v = {
    type: b.type,
    work_date: b.work_date,
    day_fraction: null,
    amount_due: 0,
    amount_paid: 0,
    amount_advance: 0,
    transcript: String(b.transcript || '').slice(0, 1000),
    client_id: b.client_id ? String(b.client_id).slice(0, 64) : null,
  };
  if (b.type === 'work') {
    const df = Number(b.day_fraction ?? 1);
    if (!(df > 0 && df <= 31)) return { ok: false, error: 'day_fraction must be between 0 and 31' };
    v.day_fraction = df;
    v.amount_due = money(b.amount_due);
    v.amount_paid = money(b.amount_paid);
  } else if (b.type === 'payment') {
    v.amount_paid = money(b.amount_paid);
    if (!v.amount_paid) return { ok: false, error: 'amount_paid required' };
  } else {
    v.amount_advance = money(b.amount_advance);
    if (!v.amount_advance) return { ok: false, error: 'amount_advance required' };
  }
  if ([v.amount_due, v.amount_paid, v.amount_advance].some((x) => x === null)) return { ok: false, error: 'invalid amount' };
  return { ok: true, value: v };
}

export function createEntry(db, body) {
  const check = validateEntry(body);
  if (!check.ok) return { status: 400, body: { error: check.error } };
  const v = check.value;
  if (v.client_id) {
    const dup = db.prepare('SELECT * FROM entries WHERE client_id = ?').get(v.client_id);
    if (dup) {
      const emp = db.prepare('SELECT * FROM employers WHERE id = ?').get(dup.employer_id);
      return { status: 200, body: { entry: dup, employer: emp, summary: employerSummary(db, emp.id), duplicate: true } };
    }
  }
  const emp = findOrCreateEmployer(db, body);
  if (!emp) return { status: 400, body: { error: 'employer_id or employer_name required' } };
  const row = appendEntry(db, { ...v, employer_id: emp.id });
  if (v.type === 'work' && v.amount_due > 0 && v.day_fraction > 0) {
    db.prepare('UPDATE employers SET daily_wage = ? WHERE id = ?').run(Math.round(v.amount_due / v.day_fraction), emp.id);
  }
  const fresh = db.prepare('SELECT * FROM employers WHERE id = ?').get(emp.id);
  return { status: 201, body: { entry: row, employer: fresh, summary: employerSummary(db, emp.id) } };
}

function lastLive(db) {
  return db
    .prepare(
      `SELECT e.*, m.name AS employer_name FROM entries e JOIN employers m ON m.id = e.employer_id
       WHERE e.deleted_at IS NULL AND e.type != 'void' ORDER BY e.id DESC LIMIT 1`,
    )
    .get();
}

export default function entryRoutes(db) {
  const r = Router();

  r.post('/entries', (req, res) => {
    const out = createEntry(db, req.body || {});
    res.status(out.status).json(out.body);
  });

  r.get('/entries', (req, res) => {
    const emp = req.query.employerId ? Number(req.query.employerId) : null;
    const rows = db
      .prepare(
        `SELECT e.*, m.name AS employer_name, m.color AS employer_color FROM entries e
         JOIN employers m ON m.id = e.employer_id
         WHERE (? IS NULL OR e.employer_id = ?) ORDER BY e.id DESC LIMIT 500`,
      )
      .all(emp, emp);
    res.json(rows);
  });

  r.get('/entries/last', (req, res) => {
    res.json(lastLive(db) || null);
  });

  // Undo: soft-delete the last live entry and record it in the chain
  r.delete('/entries/last', (req, res) => {
    const last = lastLive(db);
    if (!last) return res.status(404).json({ error: 'nothing to undo' });
    const out = voidEntry(db, last.id, 'undo');
    res.json({ voided: { ...out.voided, employer_name: last.employer_name }, summary: employerSummary(db, last.employer_id) });
  });

  // Helper edits: never overwrite. Void the old row and append a corrected one.
  r.put('/entries/:id', (req, res) => {
    const id = Number(req.params.id);
    const old = db.prepare("SELECT * FROM entries WHERE id = ? AND deleted_at IS NULL AND type != 'void'").get(id);
    if (!old) return res.status(404).json({ error: 'entry not found' });
    const merged = { ...old, ...req.body, employer_id: old.employer_id, type: old.type, client_id: null };
    const check = validateEntry(merged);
    if (!check.ok) return res.status(400).json({ error: check.error });
    const tx = db.transaction(() => {
      voidEntry(db, id, `edit by helper, replaced`);
      return appendEntry(db, { ...check.value, employer_id: old.employer_id, transcript: `[edited #${id}] ${old.transcript}` });
    });
    const row = tx();
    res.json({ entry: row, summary: employerSummary(db, old.employer_id) });
  });

  r.delete('/entries/:id', (req, res) => {
    const out = voidEntry(db, Number(req.params.id), 'cancelled by helper');
    if (!out) return res.status(404).json({ error: 'entry not found' });
    res.json({ voided: out.voided, summary: employerSummary(db, out.voided.employer_id) });
  });

  r.get('/chain/verify', (req, res) => res.json(verifyAll(db)));

  return r;
}
