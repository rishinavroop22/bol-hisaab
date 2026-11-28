import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const load = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));

export const minWages = load('minWages.json');
export const helplines = load('helplines.json');

export function minWageFor(state) {
  const s = state && minWages.states[state];
  return s ? s.unskilled_daily : null;
}

export function stateOptions() {
  return Object.entries(minWages.states).map(([id, s]) => ({ id, label: s.label, unskilled_daily: s.unskilled_daily, verify: s.verify }));
}

export function baseUrl(req) {
  const env = (process.env.PUBLIC_BASE_URL || '').trim().replace(/\/+$/, '');
  if (env) return env;
  return `${req.protocol}://${req.get('host')}`;
}

export function llmStatus() {
  return process.env.LLM_API_KEY && process.env.LLM_API_KEY !== 'your-key-here' ? 'enabled' : 'key not set';
}
