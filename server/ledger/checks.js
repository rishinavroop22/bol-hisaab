// Sanity checks run before the read-back. Pure functions (shared with the browser).

export const UNUSUAL_HIGH = 5000;
export const UNUSUAL_LOW = 50;

/**
 * @param entry pending entry
 * @param opts  { minWage } daily unskilled minimum wage for the worker's state (optional)
 * @returns [{ kind: 'overpaid'|'unusual'|'minwage', ask: boolean, ... }]
 */
export function checkEntry(entry, opts = {}) {
  const w = [];
  const acks = entry.acks || {};
  if (entry.type === 'work') {
    const due = entry.amount_due || 0;
    const df = entry.day_fraction > 0 ? entry.day_fraction : 1;
    const perDay = Math.round(due / df);
    if ((entry.amount_paid || 0) > due && !acks.overpaid) {
      w.push({ kind: 'overpaid', ask: true, paid: entry.amount_paid });
    }
    if (due > 0 && (perDay > UNUSUAL_HIGH || perDay < UNUSUAL_LOW) && !acks.unusual) {
      w.push({ kind: 'unusual', ask: true, amount: perDay });
    }
    if (opts.minWage && due > 0 && perDay < opts.minWage && perDay >= UNUSUAL_LOW) {
      w.push({ kind: 'minwage', ask: false, minWage: opts.minWage, perDay });
    }
  } else {
    const amt = entry.type === 'payment' ? entry.amount_paid : entry.amount_advance;
    if (amt > 100000 && !acks.unusual) w.push({ kind: 'unusual_total', ask: true, amount: amt });
  }
  return w;
}
