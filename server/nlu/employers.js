// Employer name extraction and fuzzy matching.
import { phoneticKey as K } from './normalize.js';

const HONORIFICS = new Set(
  ['ji', 'jee', 'sahab', 'saab', 'sahib', 'saheb', 'saahab', 'sahb', 'seth', 'sethji', 'bhaiya', 'bhaiyya', 'bhaia', 'bhai', 'madam', 'maidam', 'mem', 'memsaab', 'didi', 'garu', 'gaaru', 'gari', 'gaari', 'avaru', 'avru', 'avara', 'avarinda', 'avarige', 'sir', 'sar', 'saar', 'anna', 'akka', 'uncle', 'ankal', 'aunty', 'anti', 'mam', 'babu', 'thekedar', 'thekedaar', 'mistri', 'mestri', 'contractor'].map(K),
);
// "X ke yahan", "X ki site", "X ke ghar", Telugu "X daggara", Kannada "X hattira"
const PLACE_AFTER = [
  ['ke', /^(yahan|yaha|yahaan|ya|yan|ghar|pas|paas|liye|lie|sath|saath|site|sait|kam|kaam)$/],
  ['ki', /^(site|sait|saite|dukan|dukaan|kothi|factory|fektri|faktri)$/],
  ['ka', /^(kam|kaam|hisab|hisaab|ghar|khet)$/],
];
const PLACE_SINGLE = /^(dagara|daggara|daggira|hatira|hattira|intlo|mane|maneli|alli|nundi|nunchi|inda|ninchi)$/;
const CASE_MARKERS = /^(ne|se|ko|ka|ki|ke|nu|ki|ku|ge|ige|ige|inda|nundi)$/;

const STOP = new Set(
  ['aj', 'aaj', 'kal', 'parson', 'mai', 'main', 'maine', 'mujhe', 'mera', 'meri', 'mere', 'ham', 'hum', 'humne', 'hamne', 'unhone', 'unse', 'unko', 'usne', 'use', 'us', 'is', 'ye', 'yeh', 'vo', 'voh', 'vah', 'sab', 'sabka', 'sabse', 'kul', 'kitna', 'kitne', 'kitni', 'din', 'kam', 'site', 'sait', 'ghar', 'paisa', 'paise', 'rupaye', 'rupye', 'hafte', 'vala', 'vali', 'pichla', 'last', 'aur', 'to', 'bhi', 'ne', 'se', 'ka', 'ki', 'ke', 'ko', 'hai', 'tha', 'thi', 'the', 'mila', 'mile', 'diya', 'diye', 'kiya', 'pura', 'adha', 'advance', 'udhar', 'baki', 'hisab', 'koi', 'kisi', 'kis', 'kaun', 'kya', 'nahin', 'nahi', 'han', 'ji', 'i', 'roju', 'nenu', 'naku', 'nanu', 'nanage', 'naa', 'nana', 'nanna', 'ivatu', 'ninna', 'ninne', 'enta', 'eshtu', 'pani', 'kelasa', 'aa', 'a', 'the', 'my', 'from', 'to', 'for', 'at', 'today', 'yesterday', 'work', 'did', 'got', 'paid', 'money', 'how', 'much', 'with', 'and', 'he', 'she', 'they', 'mam', 'mother', 'apne', 'apna', 'apni', 'unka', 'unki', 'inka', 'iska', 'uska', 'chhota', 'bada', 'naya', 'purana', 'mota', 'total', 'sare', 'sari', 'motam', 'otu', 'ela', 'ella', 'andaru', 'anni', 'ee', 'aa', 'is', 'us'].map(K),
);

export function nameKey(s) {
  return K(String(s).toLowerCase().replace(/[^a-z0-9]/g, ''));
}

/** Key for a display name like "Verma ji" / "वर्मा जी" / "Reddy garu": first non-honorific word. */
export function keyForName(name, tokenizeFn) {
  const toks = tokenizeFn(String(name || '')).filter((t) => !t.sep && /[a-z]/.test(t.key));
  const main = toks.find((t) => !HONORIFICS.has(t.key)) || toks[0];
  return main ? main.key : nameKey(name);
}

/** Jaro-Winkler similarity 0..1 */
export function jaroWinkler(a, b) {
  if (a === b) return 1;
  if (!a || !b) return 0;
  const md = Math.max(0, Math.floor(Math.max(a.length, b.length) / 2) - 1);
  const am = new Array(a.length).fill(false);
  const bm = new Array(b.length).fill(false);
  let m = 0;
  for (let i = 0; i < a.length; i++) {
    for (let j = Math.max(0, i - md); j < Math.min(b.length, i + md + 1); j++) {
      if (!bm[j] && a[i] === b[j]) {
        am[i] = bm[j] = true;
        m++;
        break;
      }
    }
  }
  if (!m) return 0;
  let t = 0;
  let k = 0;
  for (let i = 0; i < a.length; i++) {
    if (!am[i]) continue;
    while (!bm[k]) k++;
    if (a[i] !== b[k]) t++;
    k++;
  }
  const jaro = (m / a.length + m / b.length + (m - t / 2) / m) / 3;
  let l = 0;
  while (l < 4 && a[l] === b[l]) l++;
  return jaro + l * 0.1 * (1 - jaro);
}

/** Best saved employer for a key. Returns { employer, score } or null. */
export function bestMatch(key, employers) {
  let best = null;
  for (const e of employers || []) {
    const ek = e.name_key || nameKey(e.name);
    let score = jaroWinkler(key, ek);
    if (Math.min(key.length, ek.length) < 3) score = key === ek ? 1 : 0;
    // "Vermani" vs "Verma": same prefix but a different word -> ask instead of merging
    else if (Math.abs(key.length - ek.length) >= 2) score = Math.min(score, 0.84);
    if (!best || score > best.score) best = { employer: e, score };
  }
  return best;
}

const cap = (s) => (/^[a-z]/.test(s) ? s.charAt(0).toUpperCase() + s.slice(1) : s);

function candidateFrom(tokens, idx, honorIdx) {
  const t = tokens[idx];
  if (!t || t.sep || !/[a-z]/.test(t.key) || t.key.length < 2) return null;
  if (STOP.has(t.key) || HONORIFICS.has(t.key)) return null;
  const parts = [cap(t.orig)];
  if (honorIdx != null) {
    const h = tokens[honorIdx].orig;
    parts.push(/^[A-Z]/.test(h) ? h.toLowerCase() : h);
  }
  return { spoken: parts.join(' '), key: t.key, tokenIndex: idx };
}

/**
 * Find who the worker is talking about.
 * @param tokens   tokens from tokenize()
 * @param employers saved employers [{id, name, name_key, daily_wage}]
 * @param exclude  Set of token indexes already used (numbers, keywords)
 */
export function findEmployer(tokens, employers, exclude = new Set()) {
  const ok = (i) => !exclude.has(i);
  // 1. "<Name> ji / sahab / garu / avaru ..."
  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.sep || !HONORIFICS.has(t.key)) continue;
    // "seth ji": honorific after honorific -> look one further back
    let n = i - 1;
    if (tokens[n] && HONORIFICS.has(tokens[n].key)) n--;
    if (n < 0 || !ok(n)) continue;
    const c = candidateFrom(tokens, n, i);
    if (c) return resolve(c, employers, 'honorific');
  }
  // 2. "<Name> ke yahan / ki site / daggara ..."
  for (let i = 1; i < tokens.length - 1; i++) {
    const t = tokens[i];
    for (const [marker, next] of PLACE_AFTER) {
      if (t.key === marker && tokens[i + 1] && next.test(tokens[i + 1].key || '') && ok(i - 1)) {
        const c = candidateFrom(tokens, i - 1, null);
        if (c) return resolve(c, employers, 'place');
      }
    }
  }
  for (let i = 1; i < tokens.length; i++) {
    if (!tokens[i].sep && PLACE_SINGLE.test(tokens[i].key) && ok(i - 1)) {
      const c = candidateFrom(tokens, i - 1, null);
      if (c) return resolve(c, employers, 'place');
    }
  }
  // 3. "<Name> ne / se / ko" only when it matches a saved employer
  for (let i = 1; i < tokens.length; i++) {
    if (!tokens[i].sep && CASE_MARKERS.test(tokens[i].key) && ok(i - 1)) {
      const c = candidateFrom(tokens, i - 1, null);
      if (c) {
        const bm = bestMatch(c.key, employers);
        if (bm && bm.score >= 0.85) return resolve(c, employers, 'case');
      }
    }
  }
  // 4. Any token that closely matches a saved employer
  let best = null;
  tokens.forEach((t, i) => {
    if (t.sep || !ok(i) || STOP.has(t.key) || t.key.length < 3 || !/[a-z]/.test(t.key)) return;
    const bm = bestMatch(t.key, employers);
    if (bm && bm.score >= 0.9 && (!best || bm.score > best.score)) best = { i, score: bm.score };
  });
  if (best) return resolve(candidateFrom(tokens, best.i, null), employers, 'known');
  return null;
}

/** Treat the whole utterance as a name (used when we explicitly asked "Kiske yahan?"). */
export function nameFromAnswer(tokens, employers, exclude = new Set()) {
  const found = findEmployer(tokens, employers, exclude);
  if (found) return found;
  const words = tokens
    .map((t, i) => ({ t, i }))
    .filter(({ t, i }) => !t.sep && !exclude.has(i) && /[a-z]/.test(t.key) && !STOP.has(t.key) && !HONORIFICS.has(t.key));
  if (!words.length) return null;
  const { t, i } = words[0];
  return resolve({ spoken: cap(t.orig), key: t.key, tokenIndex: i }, employers, 'answer');
}

/**
 * Attach match info. match: 'exact' (>= 0.85), 'similar' (0.65-0.85, ask), 'new'.
 */
export function resolve(c, employers, via) {
  if (!c) return null;
  const bm = bestMatch(c.key, employers);
  const out = { spoken: c.spoken, key: c.key, via, tokenIndex: c.tokenIndex };
  if (bm && bm.score >= 0.85) {
    return { ...out, id: bm.employer.id, name: bm.employer.name, match: 'exact', score: round(bm.score) };
  }
  if (bm && bm.score >= 0.65) {
    return { ...out, id: bm.employer.id, name: bm.employer.name, match: 'similar', score: round(bm.score) };
  }
  return { ...out, id: null, name: c.spoken, match: 'new', score: bm ? round(bm.score) : 0 };
}

const round = (x) => Math.round(x * 100) / 100;
