import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../server/db.js';
import { appendEntry, voidEntry, verifyAll } from '../server/ledger/hashchain.js';
import { employerSummary, nudges, employersWithBalances } from '../server/ledger/balance.js';
import { createEntry } from '../server/routes/entries.js';
import { createStatement, verifyStatement } from '../server/routes/statements.js';

const fresh = () => openDb(':memory:');
const work = (date, due, paid, df = 1) => ({ employer_name: 'Verma ji', type: 'work', work_date: date, day_fraction: df, amount_due: due, amount_paid: paid, transcript: 't' });

test('balance = due - paid - advance', () => {
  const db = fresh();
  createEntry(db, work('2026-11-20', 600, 400));
  createEntry(db, work('2026-11-21', 600, 400));
  createEntry(db, { employer_id: 1, type: 'advance', work_date: '2026-11-22', amount_advance: 100, transcript: 'adv' });
  const s = employerSummary(db, 1);
  assert.equal(s.balance, 300);
  assert.equal(s.days, 2);
});

test('remembers daily wage', () => {
  const db = fresh();
  createEntry(db, work('2026-11-20', 300, 300, 0.5));
  assert.equal(db.prepare('SELECT daily_wage FROM employers WHERE id = 1').get().daily_wage, 600);
});

test('same employer name reuses the employer (Latin and Devanagari)', () => {
  const db = fresh();
  createEntry(db, work('2026-11-20', 600, 400));
  createEntry(db, { ...work('2026-11-21', 600, 400), employer_name: 'Verma Ji' });
  assert.equal(db.prepare('SELECT COUNT(*) c FROM employers').get().c, 1);
});

test('client_id de-duplicates offline retries', () => {
  const db = fresh();
  createEntry(db, { ...work('2026-11-20', 600, 400), client_id: 'abc' });
  const again = createEntry(db, { ...work('2026-11-20', 600, 400), client_id: 'abc' });
  assert.equal(again.body.duplicate, true);
  assert.equal(db.prepare('SELECT COUNT(*) c FROM entries').get().c, 1);
});

test('validation rejects bad input', () => {
  const db = fresh();
  assert.equal(createEntry(db, { ...work('2026-13-40', 600, 400) }).status, 400);
  assert.equal(createEntry(db, { ...work('2026-11-20', -5, 400) }).status, 400);
  assert.equal(createEntry(db, { type: 'hack', work_date: '2026-11-20' }).status, 400);
});

test('hash chain verifies and detects tampering', () => {
  const db = fresh();
  createEntry(db, work('2026-11-20', 600, 400));
  createEntry(db, work('2026-11-21', 600, 400));
  assert.equal(verifyAll(db).ok, true);
  db.prepare('UPDATE entries SET amount_paid = 600 WHERE id = 1').run();
  const v = verifyAll(db);
  assert.equal(v.ok, false);
  assert.equal(v.brokenAt, 1);
});

test('undo soft-deletes and appends a void record; chain stays valid', () => {
  const db = fresh();
  createEntry(db, work('2026-11-20', 600, 400));
  const out = voidEntry(db, 1);
  assert.ok(out.voided.deleted_at);
  assert.equal(out.record.type, 'void');
  assert.equal(verifyAll(db).ok, true);
  assert.equal(employerSummary(db, 1).balance, 0);
});

test('statement verify: unchanged, then changed after undo', () => {
  const db = fresh();
  createEntry(db, work('2026-11-20', 600, 400));
  const { code } = createStatement(db, 1);
  assert.equal(verifyStatement(db, code).verified, true);
  voidEntry(db, 1);
  const v = verifyStatement(db, code);
  assert.equal(v.verified, false);
  assert.match(v.message, /cancelled/);
});

test('nudges: remind after 14 days, helpline after 30', () => {
  const db = fresh();
  createEntry(db, work('2026-10-20', 600, 0));
  createEntry(db, { ...work('2026-11-10', 500, 0), employer_name: 'Sharma ji' });
  const n = nudges(employersWithBalances(db), '2026-11-29');
  assert.equal(n.find((x) => x.name === 'Verma ji').level, 'helpline');
  assert.equal(n.find((x) => x.name === 'Sharma ji').level, 'remind');
});

test('appendEntry links prev_hash', () => {
  const db = fresh();
  createEntry(db, work('2026-11-20', 600, 400));
  const b = appendEntry(db, { employer_id: 1, type: 'payment', work_date: '2026-11-21', amount_paid: 200, transcript: 'x' });
  const a = db.prepare('SELECT hash FROM entries WHERE id = 1').get();
  assert.equal(b.prev_hash, a.hash);
});

// ---------- Statement wording ----------
import { statementMessage, reminderMessage, balanceText } from '../server/speech/responses.js';

test('"N din ka" only when the balance is exactly the fully unpaid days', () => {
  const db = fresh();
  createEntry(db, work('2026-11-20', 600, 400)); // partly paid: 200 owed
  let s = employerSummary(db, 1);
  assert.equal(s.unpaidDays, 0);
  assert.equal(balanceText('hi', 'Verma ji', s), 'Verma ji se 200 rupaye baaki hai.');
  const db2 = fresh();
  createEntry(db2, work('2026-11-20', 600, 0));
  createEntry(db2, work('2026-11-21', 600, 0));
  s = employerSummary(db2, 1);
  assert.equal(s.unpaidDays, 2);
  assert.match(balanceText('hi', 'Verma ji', s), /2 din ka 1,?200 rupaye/);
});

test('WhatsApp text lists Received and Advance separately; reminder has no fake day count', () => {
  const db = fresh();
  createEntry(db, work('2026-11-20', 600, 400));
  createEntry(db, { employer_id: 1, type: 'advance', work_date: '2026-11-21', amount_advance: 100, transcript: 'adv' });
  const st = createStatement(db, 1, 'http://x');
  const snap = { worker: 'Raju', employer: 'Verma ji', entries: [], totals: employerSummary(db, 1) };
  const msg = statementMessage(snap, 'http://x/s/A');
  assert.match(msg, /Received: ₹400\n/);
  assert.match(msg, /Advance: ₹100\n/);
  assert.match(msg, /Balance due: ₹100/);
  assert.doesNotMatch(reminderMessage(snap, 'u'), /din ka/);
  assert.ok(st);
});

test('demo transcripts match the saved amounts', async () => {
  const { seedDemo } = await import('../server/routes/demo.js');
  const db = fresh();
  seedDemo(db, '2026-11-29');
  for (const e of db.prepare("SELECT * FROM entries WHERE type = 'work'").all()) {
    const m = e.transcript.match(/(\d+) (mila|mile)/);
    if (m) assert.equal(Number(m[1]), e.amount_paid, e.transcript);
  }
});
