import { Router } from 'express';
import { getProfile, now } from '../db.js';
import { appendEntry } from '../ledger/hashchain.js';
import { findOrCreateEmployer } from './entries.js';
import { todayISO, addDays, weekdayOf } from '../nlu/dates.js';

/** 3 employers, ~3 weeks of realistic entries ending today. */
export function seedDemo(db, today) {
  resetAll(db);
  if (!getProfile(db)) {
    db.prepare("INSERT INTO profile (id, name, lang, state, created_at) VALUES (1, 'Raju', 'hi', 'karnataka', ?)").run(now());
  }
  const verma = findOrCreateEmployer(db, { employer_name: 'Verma ji' });
  const sharma = findOrCreateEmployer(db, { employer_name: 'Sharma ji' });
  const reddy = findOrCreateEmployer(db, { employer_name: 'Reddy garu' });

  const plan = [];
  // Reddy garu: an old unpaid job from 5 weeks ago (triggers the 30-day helpline nudge)
  plan.push([reddy, -36, 'work', 1, 700, 300, 'Reddy garu ke ghar putai ka kaam kiya, 700 banta tha, 300 mila']);
  plan.push([reddy, -35, 'work', 1, 700, 0, 'Reddy garu ke ghar poora din, 700 banta tha, kuch nahi mila']);
  for (let d = -20; d <= 0; d++) {
    const date = addDays(today, d);
    const wd = weekdayOf(date);
    if (wd === 0) continue; // Sunday off
    if (d >= -20 && d <= -9 && wd !== 3) {
      const got = d % 3 === 0 ? 600 : 400;
      plan.push([verma, d, 'work', 1, 600, got, `Verma ji ki site pe poora din kaam kiya, 600 banta tha, ${got} mila`]);
    } else if (wd === 3 && d < -1) {
      plan.push([sharma, d, 'work', 0.5, 300, 0, 'Sharma ji ke yahan aadha din kaam kiya, 300 banta tha, kuch nahi mila']);
    } else if (d > -9 && d < 0) {
      plan.push([sharma, d, 'work', 1, 550, 500, 'Sharma ji ke yahan poora din, 550 banta tha, 500 mile']);
    }
  }
  plan.push([verma, -8, 'payment', null, 0, 1000, 'Verma ji ne 1000 diye']);
  plan.push([sharma, -3, 'advance', null, 0, 0, 'Sharma ji se 1000 advance liya', 1000]);

  plan.sort((a, b) => a[1] - b[1]);
  for (const [emp, d, type, df, due, paid, transcript, adv] of plan) {
    appendEntry(db, {
      employer_id: emp.id,
      type,
      work_date: addDays(today, d),
      day_fraction: type === 'work' ? df : null,
      amount_due: type === 'work' ? due : 0,
      amount_paid: type === 'advance' ? 0 : paid,
      amount_advance: adv || 0,
      transcript,
    });
  }
  db.prepare('UPDATE employers SET daily_wage = ? WHERE id = ?').run(600, verma.id);
  db.prepare('UPDATE employers SET daily_wage = ? WHERE id = ?').run(550, sharma.id);
  db.prepare('UPDATE employers SET daily_wage = ? WHERE id = ?').run(700, reddy.id);
  return { employers: 3, entries: plan.length };
}

export function resetAll(db, { profile = false } = {}) {
  db.exec('DELETE FROM statement_responses; DELETE FROM statements; DELETE FROM entries; DELETE FROM employers;');
  if (profile) db.exec('DELETE FROM profile;');
}

export default function demoRoutes(db) {
  const r = Router();
  r.post('/demo/seed', (req, res) => res.json({ ok: true, ...seedDemo(db, todayISO(req.body && req.body.today)) }));
  r.post('/demo/reset', (req, res) => {
    resetAll(db, { profile: !!(req.body && req.body.profile) });
    res.json({ ok: true });
  });
  return r;
}
