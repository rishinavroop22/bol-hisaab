import { Router } from 'express';
import { employersWithBalances, employerSummary, weeklySummary, nudges } from '../ledger/balance.js';
import { todayISO } from '../nlu/dates.js';
import { tokenize } from '../nlu/normalize.js';
import { keyForName } from '../nlu/employers.js';
import { helplines } from '../config/index.js';

export default function employerRoutes(db) {
  const r = Router();

  r.get('/employers', (req, res) => res.json(employersWithBalances(db)));

  r.patch('/employers/:id', (req, res) => {
    const id = Number(req.params.id);
    const e = db.prepare('SELECT * FROM employers WHERE id = ?').get(id);
    if (!e) return res.status(404).json({ error: 'employer not found' });
    const name = typeof req.body.name === 'string' && req.body.name.trim() ? req.body.name.trim().slice(0, 60) : e.name;
    const wage = req.body.daily_wage === null ? null : Number.isFinite(Number(req.body.daily_wage)) ? Math.round(Number(req.body.daily_wage)) : e.daily_wage;
    db.prepare('UPDATE employers SET name = ?, name_key = ?, daily_wage = ? WHERE id = ?').run(name, keyForName(name, tokenize), wage, id);
    res.json(db.prepare('SELECT * FROM employers WHERE id = ?').get(id));
  });

  r.get('/balance/:employerId', (req, res) => {
    const e = db.prepare('SELECT * FROM employers WHERE id = ?').get(Number(req.params.employerId));
    if (!e) return res.status(404).json({ error: 'employer not found' });
    res.json({ employer: e, ...employerSummary(db, e.id) });
  });

  r.get('/summary', (req, res) => {
    const today = todayISO(req.query.today);
    res.json({ period: 'week', ...weeklySummary(db, today) });
  });

  r.get('/nudges', (req, res) => {
    const today = todayISO(req.query.today);
    res.json({ nudges: nudges(employersWithBalances(db), today), helpline: helplines.default });
  });

  return r;
}
