// Date words -> ISO dates. "kal" means yesterday because the worker is logging past work.
import { phoneticKey as K } from './normalize.js';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export function todayISO(clientToday) {
  if (typeof clientToday === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(clientToday)) return clientToday;
  return new Date(Date.now() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

export function addDays(iso, n) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function weekdayOf(iso) {
  return new Date(iso + 'T00:00:00Z').getUTCDay(); // 0 = Sunday
}

export function daysBetween(a, b) {
  return Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 86400000);
}

/** Monday of the week containing iso. */
export function weekStart(iso) {
  const wd = weekdayOf(iso);
  return addDays(iso, -((wd + 6) % 7));
}

const set = (words) => new Set(words.map(K));
const TODAY = set(['aaj', 'aj', 'today', 'aaja', 'ivala', 'ivvala', 'iroju', 'eeroju', 'nedu', 'ivattu', 'indu', 'ivathu', 'ajj']);
const YESTERDAY = set(['kal', 'kall', 'kalh', 'yesterday', 'ninna', 'ninne', 'nenne']);
const DBY = set(['parson', 'parso', 'parsoon', 'parsun', 'parsu', 'monna', 'monne']);

const WEEKDAYS = [
  [0, /^(raviv|itvar|itavar|aitvar|aitavar|adivar|bhanuv|banuv|sunday|sandey|sande)/],
  [1, /^(somv|somav|monday|mande)/],
  [2, /^(mangalv|mangalav|tuesday|tusday|tyuj)/],
  [3, /^(budhv|budhav|budv|budav|vednesday|venesday|bundh)/],
  [4, /^(guruv|guruav|brihaspat|virvar|virav|thursday|tharsday)/],
  [5, /^(shukrav|shukrv|sukrav|sukrv|shukrava|friday|fraiday)/],
  [6, /^(shaniv|saniv|shanivar|saturday|satarday|sanichar)/],
];

/**
 * Find a date in the tokens.
 * Returns { date, rel, explicit } where rel is 'today' | 'yesterday' | 'dby' | 'weekday' | 'date'.
 */
export function findDate(tokens, numbers, today) {
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.sep) continue;
    const k = t.key;
    // "ee roju" (Telugu: this day)
    if ((k === 'i' || k === 'e') && tokens[i + 1] && /^roj/.test(tokens[i + 1].key || '')) return { date: today, rel: 'today', explicit: true };
    if (TODAY.has(k)) return { date: today, rel: 'today', explicit: true };
    if (YESTERDAY.has(k)) return { date: addDays(today, -1), rel: 'yesterday', explicit: true };
    if (DBY.has(k)) return { date: addDays(today, -2), rel: 'dby', explicit: true };
    for (const [wd, re] of WEEKDAYS) {
      if (re.test(k)) {
        const diff = (weekdayOf(today) - wd + 7) % 7;
        const date = addDays(today, -diff);
        return { date, rel: diff === 0 ? 'today' : diff === 1 ? 'yesterday' : 'weekday', explicit: true };
      }
    }
  }
  const dn = (numbers || []).find((n) => n.kind === 'date' && n.value >= 1 && n.value <= 31);
  if (dn) {
    const [y, m] = today.split('-').map(Number);
    let date = `${y}-${String(m).padStart(2, '0')}-${String(dn.value).padStart(2, '0')}`;
    if (date > today || !isValidDate(date)) {
      const pm = m === 1 ? 12 : m - 1;
      const py = m === 1 ? y - 1 : y;
      date = `${py}-${String(pm).padStart(2, '0')}-${String(dn.value).padStart(2, '0')}`;
    }
    if (isValidDate(date)) return { date, rel: relOf(date, today), explicit: true };
  }
  return { date: today, rel: 'today', explicit: false };
}

function isValidDate(iso) {
  const d = new Date(iso + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === iso;
}

export function relOf(date, today) {
  const diff = daysBetween(date, today);
  if (diff === 0) return 'today';
  if (diff === 1) return 'yesterday';
  if (diff === 2) return 'dby';
  return 'date';
}
