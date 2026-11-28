import { Router } from 'express';
import { getProfile, now } from '../db.js';
import { stateOptions, minWageFor } from '../config/index.js';

const LANGS = new Set(['hi', 'te', 'kn']);

export default function profileRoutes(db) {
  const r = Router();

  r.get('/profile', (req, res) => {
    const p = getProfile(db);
    res.json({ profile: p, minWage: p ? minWageFor(p.state) : null, states: stateOptions() });
  });

  r.put('/profile', (req, res) => {
    const cur = getProfile(db);
    const b = req.body || {};
    const name = typeof b.name === 'string' ? b.name.trim().slice(0, 60) : cur ? cur.name : null;
    const lang = LANGS.has(b.lang) ? b.lang : cur ? cur.lang : 'hi';
    const state = b.state === null || b.state === '' ? null : typeof b.state === 'string' && minWageFor(b.state) ? b.state : cur ? cur.state : null;
    db.prepare(
      `INSERT INTO profile (id, name, lang, state, created_at) VALUES (1, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET name = excluded.name, lang = excluded.lang, state = excluded.state`,
    ).run(name, lang, state, cur ? cur.created_at : now());
    const p = getProfile(db);
    res.json({ profile: p, minWage: minWageFor(p.state) });
  });

  return r;
}
