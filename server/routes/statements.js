import { Router } from 'express';
import crypto from 'node:crypto';
import { getProfile, now } from '../db.js';
import { liveEntries, summarize } from '../ledger/balance.js';
import { headHash, verifyAll } from '../ledger/hashchain.js';
import { statementMessage, reminderMessage } from '../speech/responses.js';
import { baseUrl } from '../config/index.js';
import { renderStatementPage } from '../statementPage.js';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I

function newCode(db) {
  for (let i = 0; i < 10; i++) {
    const bytes = crypto.randomBytes(6);
    const code = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
    if (!db.prepare('SELECT 1 FROM statements WHERE code = ?').get(code)) return code;
  }
  throw new Error('could not allocate code');
}

export function createStatement(db, employerId) {
  const emp = db.prepare('SELECT * FROM employers WHERE id = ?').get(employerId);
  if (!emp) return null;
  const rows = liveEntries(db, emp.id);
  const profile = getProfile(db);
  const totals = summarize(rows);
  const snapshot = {
    worker: profile ? profile.name : null,
    employer: emp.name,
    employer_id: emp.id,
    entries: rows.map((r) => ({
      id: r.id, type: r.type, work_date: r.work_date, day_fraction: r.day_fraction,
      amount_due: r.amount_due, amount_paid: r.amount_paid, amount_advance: r.amount_advance,
      transcript: r.transcript, hash: r.hash,
    })),
    totals,
    generated_at: now(),
  };
  const code = newCode(db);
  db.prepare(
    'INSERT INTO statements (code, employer_id, from_date, to_date, snapshot_json, head_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ).run(code, emp.id, totals.firstDate, totals.lastDate, JSON.stringify(snapshot), headHash(db), snapshot.generated_at);
  return { code, snapshot };
}

/** Check that the statement's entries are still exactly as they were, and the chain is intact. */
export function verifyStatement(db, code) {
  const st = db.prepare('SELECT * FROM statements WHERE code = ?').get(code);
  if (!st) return null;
  const snap = JSON.parse(st.snapshot_json);
  const chain = verifyAll(db);
  const problems = [];
  if (!chain.ok) problems.push(`ledger chain broken at entry #${chain.brokenAt}`);
  if (st.head_hash !== '0'.repeat(64) && !db.prepare('SELECT 1 FROM entries WHERE hash = ?').get(st.head_hash)) {
    problems.push('ledger head at statement time is missing');
  }
  for (const e of snap.entries) {
    const row = db.prepare('SELECT hash, deleted_at FROM entries WHERE id = ?').get(e.id);
    if (!row || row.hash !== e.hash) problems.push(`entry #${e.id} was changed`);
    else if (row.deleted_at) problems.push(`entry #${e.id} was cancelled after this statement`);
  }
  const verified = problems.length === 0;
  return {
    verified,
    status: verified ? 'Verified' : 'Changed',
    message: verified ? `Verified: entries unchanged since ${st.created_at}` : `Changed: ${problems.join('; ')}`,
    created_at: st.created_at,
    head_hash: st.head_hash,
    problems,
  };
}

export function responsesFor(db, code) {
  return db.prepare('SELECT response, note, created_at FROM statement_responses WHERE code = ? ORDER BY id').all(code);
}

export default function statementRoutes(db) {
  const r = Router();

  // POST /api/statements { employerId } -> { code, url, whatsappText, reminderText }
  r.post('/statements', (req, res) => {
    const out = createStatement(db, Number(req.body && req.body.employerId));
    if (!out) return res.status(404).json({ error: 'employer not found' });
    const url = `${baseUrl(req)}/s/${out.code}`;
    res.status(201).json({
      code: out.code,
      url,
      whatsappText: statementMessage(out.snapshot, url),
      reminderText: reminderMessage(out.snapshot, url),
      totals: out.snapshot.totals,
    });
  });

  r.get('/statements/:code', (req, res) => {
    const st = db.prepare('SELECT * FROM statements WHERE code = ?').get(String(req.params.code).toUpperCase());
    if (!st) return res.status(404).json({ error: 'statement not found' });
    res.json({ code: st.code, created_at: st.created_at, head_hash: st.head_hash, snapshot: JSON.parse(st.snapshot_json), responses: responsesFor(db, st.code) });
  });

  r.get('/statements/:code/verify', (req, res) => {
    const v = verifyStatement(db, String(req.params.code).toUpperCase());
    if (!v) return res.status(404).json({ error: 'statement not found' });
    res.json(v);
  });

  // The employer confirms or disputes the statement from the shared link.
  r.post('/statements/:code/respond', (req, res) => {
    const code = String(req.params.code).toUpperCase();
    if (!db.prepare('SELECT 1 FROM statements WHERE code = ?').get(code)) return res.status(404).json({ error: 'statement not found' });
    const response = req.body && req.body.response;
    if (!['confirm', 'dispute'].includes(response)) return res.status(400).json({ error: 'response must be confirm or dispute' });
    const note = typeof req.body.note === 'string' ? req.body.note.trim().slice(0, 500) : null;
    db.prepare('INSERT INTO statement_responses (code, response, note, created_at) VALUES (?, ?, ?, ?)').run(code, response, note, now());
    res.status(201).json({ ok: true, responses: responsesFor(db, code) });
  });

  return r;
}

export function statementPageRoute(db) {
  return (req, res) => {
    const code = String(req.params.code).toUpperCase();
    const st = db.prepare('SELECT * FROM statements WHERE code = ?').get(code);
    res.set('Cache-Control', 'no-store');
    if (!st) return res.status(404).type('html').send(renderStatementPage(null));
    res.type('html').send(
      renderStatementPage({
        code,
        created_at: st.created_at,
        head_hash: st.head_hash,
        snapshot: JSON.parse(st.snapshot_json),
        verify: verifyStatement(db, code),
        responses: responsesFor(db, code),
      }),
    );
  };
}
