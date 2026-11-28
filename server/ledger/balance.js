// Balances, totals, weekly summary and "wage theft" nudges.
// Balance = sum(due) - sum(paid) - sum(advance). Positive = employer owes the worker.
import { weekStart, daysBetween } from '../nlu/dates.js';

/** Pure summary of one employer's live entries (no voids, no soft-deleted). */
export function summarize(entries) {
  const rows = [...entries].sort((a, b) => (a.work_date === b.work_date ? a.id - b.id : a.work_date < b.work_date ? -1 : 1));
  let due = 0;
  let paid = 0;
  let advance = 0;
  let days = 0;
  let running = 0;
  let pendingDays = 0;
  let unpaidDays = 0; // work days since the last settle-up with nothing paid
  let unpaidDue = 0;
  let oldestUnpaid = null;
  let lastPayment = null;
  for (const r of rows) {
    due += r.amount_due;
    paid += r.amount_paid;
    advance += r.amount_advance;
    running += r.amount_due - r.amount_paid - r.amount_advance;
    if (r.type === 'work') {
      days += r.day_fraction || 0;
      pendingDays += r.day_fraction || 0;
      if (r.amount_paid === 0 && r.amount_advance === 0) {
        unpaidDays += r.day_fraction || 0;
        unpaidDue += r.amount_due;
      }
      if (running > 0 && !oldestUnpaid) oldestUnpaid = r.work_date;
    }
    if (r.amount_paid > 0) lastPayment = r.work_date;
    if (running <= 0) {
      pendingDays = 0;
      unpaidDays = 0;
      unpaidDue = 0;
      oldestUnpaid = null;
    }
  }
  return {
    due, paid, advance,
    balance: due - paid - advance,
    days: round2(days),
    pendingDays: round2(pendingDays),
    // "N din ka ₹X baaki" is only true when the balance is exactly those fully unpaid days
    unpaidDays: unpaidDays > 0 && unpaidDue === due - paid - advance ? round2(unpaidDays) : 0,
    oldestUnpaid,
    lastPayment,
    entries: rows.length,
    firstDate: rows.length ? rows[0].work_date : null,
    lastDate: rows.length ? rows[rows.length - 1].work_date : null,
  };
}

const round2 = (x) => Math.round(x * 100) / 100;

const LIVE = "deleted_at IS NULL AND type != 'void'";

export function liveEntries(db, employerId) {
  return db.prepare(`SELECT * FROM entries WHERE employer_id = ? AND ${LIVE} ORDER BY work_date, id`).all(employerId);
}

export function employerSummary(db, employerId) {
  return summarize(liveEntries(db, employerId));
}

/** All employers with their balances and latest statement response. */
export function employersWithBalances(db) {
  const emps = db.prepare('SELECT * FROM employers ORDER BY id').all();
  const all = db.prepare(`SELECT * FROM entries WHERE ${LIVE}`).all();
  const byEmp = new Map();
  for (const r of all) {
    if (!byEmp.has(r.employer_id)) byEmp.set(r.employer_id, []);
    byEmp.get(r.employer_id).push(r);
  }
  const resp = db
    .prepare(
      `SELECT s.employer_id, r.response, r.created_at, s.code FROM statement_responses r
       JOIN statements s ON s.code = r.code ORDER BY r.id`,
    )
    .all();
  const lastResp = new Map();
  for (const r of resp) lastResp.set(r.employer_id, { response: r.response, at: r.created_at, code: r.code });
  return emps.map((e) => ({ ...e, ...summarize(byEmp.get(e.id) || []), response: lastResp.get(e.id) || null }));
}

export function weeklySummary(db, today) {
  const from = weekStart(today);
  const rows = db.prepare(`SELECT * FROM entries WHERE ${LIVE} AND work_date >= ? AND work_date <= ?`).all(from, today);
  let days = 0;
  let earned = 0;
  let received = 0;
  for (const r of rows) {
    if (r.type === 'work') {
      days += r.day_fraction || 0;
      earned += r.amount_due;
    }
    received += r.amount_paid + r.amount_advance;
  }
  return { from, to: today, days: round2(days), earned, received, pending: earned - received };
}

/**
 * Nudges for money that has been owed too long.
 * >= 14 days: offer to remind the employer. >= 30 days: also suggest a labour helpline.
 */
export function nudges(employers, today) {
  const out = [];
  for (const e of employers) {
    if (e.balance <= 0 || !e.oldestUnpaid) continue;
    const age = daysBetween(e.oldestUnpaid, today);
    if (age >= 30) out.push({ employerId: e.id, name: e.name, balance: e.balance, age, weeks: Math.floor(age / 7), level: 'helpline' });
    else if (age >= 14) out.push({ employerId: e.id, name: e.name, balance: e.balance, age, weeks: Math.floor(age / 7), level: 'remind' });
  }
  return out.sort((a, b) => b.age - a.age);
}
