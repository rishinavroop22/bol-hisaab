// Tamper-evident ledger: every entry stores sha256(prev_hash + canonical JSON of the entry).
// Changing, inserting or removing any past row breaks every hash after it.
// Undo never deletes: it sets deleted_at (not hashed) AND appends a hash-chained 'void' record.
import crypto from 'node:crypto';
import { now } from '../db.js';

export const GENESIS = '0'.repeat(64);

export function canonical(e) {
  return JSON.stringify({
    id: e.id,
    employer_id: e.employer_id,
    type: e.type,
    work_date: e.work_date,
    day_fraction: e.day_fraction ?? null,
    amount_due: e.amount_due,
    amount_paid: e.amount_paid,
    amount_advance: e.amount_advance,
    transcript: e.transcript,
    created_at: e.created_at,
    voids_id: e.voids_id ?? null,
  });
}

export function hashEntry(prevHash, e) {
  return crypto.createHash('sha256').update(prevHash + canonical(e)).digest('hex');
}

export function headHash(db) {
  const row = db.prepare('SELECT hash FROM entries ORDER BY id DESC LIMIT 1').get();
  return row ? row.hash : GENESIS;
}

/** Append a row to the chain inside a transaction. Returns the stored row. */
export function appendEntry(db, data) {
  const tx = db.transaction((d) => {
    const last = db.prepare('SELECT id, hash FROM entries ORDER BY id DESC LIMIT 1').get();
    const row = {
      id: last ? last.id + 1 : 1,
      employer_id: d.employer_id,
      type: d.type,
      work_date: d.work_date,
      day_fraction: d.day_fraction ?? null,
      amount_due: d.amount_due || 0,
      amount_paid: d.amount_paid || 0,
      amount_advance: d.amount_advance || 0,
      transcript: d.transcript || '',
      created_at: d.created_at || now(),
      voids_id: d.voids_id ?? null,
      client_id: d.client_id || null,
      prev_hash: last ? last.hash : GENESIS,
    };
    row.hash = hashEntry(row.prev_hash, row);
    db.prepare(
      `INSERT INTO entries (id, employer_id, type, work_date, day_fraction, amount_due, amount_paid, amount_advance,
        transcript, created_at, voids_id, client_id, prev_hash, hash)
       VALUES (@id, @employer_id, @type, @work_date, @day_fraction, @amount_due, @amount_paid, @amount_advance,
        @transcript, @created_at, @voids_id, @client_id, @prev_hash, @hash)`,
    ).run(row);
    return row;
  });
  return tx(data);
}

/** Void (soft-delete) an entry and record the void in the chain. */
export function voidEntry(db, id, reason = 'undo') {
  const tx = db.transaction(() => {
    const e = db.prepare('SELECT * FROM entries WHERE id = ? AND deleted_at IS NULL AND type != ?').get(id, 'void');
    if (!e) return null;
    const ts = now();
    db.prepare('UPDATE entries SET deleted_at = ? WHERE id = ?').run(ts, id);
    const v = appendEntry(db, {
      employer_id: e.employer_id,
      type: 'void',
      work_date: e.work_date,
      transcript: `[${reason}] cancels entry #${id}`,
      voids_id: id,
      created_at: ts,
    });
    return { voided: { ...e, deleted_at: ts }, record: v };
  });
  return tx();
}

/** Recompute the whole chain. */
export function verifyChain(rows) {
  let prev = GENESIS;
  for (const r of rows) {
    if (r.prev_hash !== prev) return { ok: false, brokenAt: r.id, reason: 'link' };
    if (hashEntry(prev, r) !== r.hash) return { ok: false, brokenAt: r.id, reason: 'content' };
    prev = r.hash;
  }
  return { ok: true, count: rows.length, head: prev };
}

export function verifyAll(db) {
  return verifyChain(db.prepare('SELECT * FROM entries ORDER BY id').all());
}
