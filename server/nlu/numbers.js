// Spoken numbers in Hindi, English, Telugu and Kannada -> integers.
// Handles digits ("600", "1,200"), words ("paanch sau pachas"), and Hindi fractions
// ("dedh sau" 150, "dhai hazaar" 2500, "saadhe teen sau" 350, "sava sau" 125, "paune do sau" 175).
import { phoneticKey as K } from './normalize.js';

const VALUE = new Map();
const MULT = new Map();
const ADJ = new Map();
const add = (map, obj) => {
  for (const [words, v] of Object.entries(obj)) for (const w of words.split('|')) map.set(K(w), v);
};

// --- Hindi (Latin spellings; Devanagari arrives transliterated to the same keys) ---
add(VALUE, {
  ek: 1, do: 2, 'teen|tin': 3, 'char|chaar': 4, 'paanch|panch|panc': 5, 'chhe|chhah|chah|che|chheh|chha': 6,
  'saat|sat': 7, 'aath|ath': 8, nau: 9, das: 10, 'gyarah|gyara|gyaarah': 11, 'barah|bara|baarah': 12,
  'terah|tera': 13, 'chaudah|chauda': 14, 'pandrah|pandra': 15, 'solah|sola': 16, 'satrah|satra': 17,
  'atharah|athara|attharah': 18, 'unnis|unis': 19, 'bees|bis': 20, ikkis: 21, bais: 22, teis: 23,
  chaubis: 24, 'pachchis|pachis': 25, chhabbis: 26, sattais: 27, atthais: 28, untis: 29, 'tees|tis': 30,
  'paintis|pentis': 35, 'chalis|chaalis|chaalees': 40, paintalis: 45, 'pachas|pachaas': 50, pachpan: 55,
  saath: 60, painsath: 65, sattar: 70, pachattar: 75, 'assi|assee': 80, pachasi: 85, nabbe: 90,
  'dedh|derh|der|dedhh': 1.5, 'dhai|adhai|dhaai|arhai|adhaai': 2.5,
});
// --- English ---
add(VALUE, {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70,
  eighty: 80, ninety: 90,
});
// --- Telugu ---
add(VALUE, {
  okati: 1, rendu: 2, 'moodu|mudu': 3, 'naalugu|nalugu': 4, aidu: 5, 'aaru|aru': 6, 'edu|eedu': 7,
  enimidi: 8, tommidi: 9, padi: 10, iravai: 20, muppai: 30, nalabhai: 40, 'yaabhai|yabhai|ebhai': 50,
  aravai: 60, debbai: 70, enabhai: 80, tombhai: 90,
});
// --- Kannada ---
add(VALUE, {
  ondu: 1, eradu: 2, mooru: 3, 'naalku|nalku': 4, elu: 7, entu: 8, ombattu: 9, hattu: 10,
  ippattu: 20, moovattu: 30, nalavattu: 40, aivattu: 50, aravattu: 60, eppattu: 70, embattu: 80,
  tombattu: 90, innooru: 200, munnooru: 300, naanooru: 400, ainooru: 500, aarunooru: 600,
  elunooru: 700, entunooru: 800, ombainooru: 900,
});

add(MULT, {
  'sau|hundred|vanda|vandalu|vandala|nooru|nuru|noota': 100,
  'hajar|hazar|hazaar|hajaar|thousand|veyyi|veyi|velu|vela|saavira|savira|saavirada': 1000,
  'lakh|lac|laakh|lakhs': 100000,
});
add(ADJ, { 'saadhe|sadhe|sade|saade|sarhe|saarhe': 0.5, 'sava|sawa|savaa': 0.25, 'paune|pone|paun': -0.25 });

// Small words that are also ordinary words ("do" = give, "ek" = a, "saath" = with...).
// They count as numbers only when followed by a multiplier or a unit.
const AMBIGUOUS = new Set(
  ['ek', 'do', 'teen', 'char', 'saat', 'nau', 'saath', 'tera', 'bara', 'sola', 'one', 'aidu', 'aaru', 'edu', 'elu', 'padi', 'che', 'chha', 'ath', 'aath', 'tin', 'sat', 'bis', 'tis', 'nine', 'ten', 'two', 'eight', 'der'].map(K),
);

const DAY_UNITS = new Set(['din', 'dino', 'dinon', 'dinn', 'day', 'days', 'roju', 'rojulu', 'roj', 'roja', 'dina', 'dinagalu', 'dihadi', 'dihari', 'divas'].map(K));
const DATE_UNITS = new Set(['tarikh', 'tareekh', 'taarikh', 'tarik', 'tariq', 'date', 'tedi', 'tedee', 'tedhi', 'tariku', 'taareeku', 'tarik'].map(K));
const MONEY_UNITS = new Set(['rupaye', 'rupaya', 'rupay', 'rupee', 'rupees', 'rs', 'rupye', 'rupaiye', 'rupayalu', 'rupayi', 'rupe', 'rupiya', 'rupiye', 'rupai', 'bucks'].map(K));
const TIME_UNITS = new Set(['baje', 'bajje', 'ghante', 'ghanta', 'minute', 'minat', 'hour', 'hours', 'ganta', 'gantalu', 'gante'].map(K));
const ORDINAL_FILLERS = new Set(['va', 've', 'ne', 'th', 'st', 'nd', 'rd', 'vi'].map(K));

export const isDayUnit = (k) => DAY_UNITS.has(k);
export const isMoneyUnit = (k) => MONEY_UNITS.has(k);

const isDigits = (k) => /^\d+(\.\d+)?$/.test(k);

function info(tok) {
  if (!tok || tok.sep) return null;
  const k = tok.key;
  if (isDigits(k)) return { kind: 'val', v: parseFloat(k), digit: true };
  if (VALUE.has(k)) return { kind: 'val', v: VALUE.get(k) };
  if (MULT.has(k)) return { kind: 'mult', v: MULT.get(k) };
  if (ADJ.has(k)) return { kind: 'adj', v: ADJ.get(k) };
  return null;
}

function unitAfter(tokens, j) {
  let t = tokens[j];
  if (t && !t.sep && ORDINAL_FILLERS.has(t.key)) t = tokens[j + 1];
  if (!t || t.sep) return null;
  if (DAY_UNITS.has(t.key)) return 'days';
  if (DATE_UNITS.has(t.key)) return 'date';
  if (TIME_UNITS.has(t.key)) return 'time';
  if (MONEY_UNITS.has(t.key)) return 'money';
  return null;
}

/**
 * Find every number in the token list.
 * Returns [{ value, start, end, kind }] where kind is 'money' | 'days' | 'date' | 'time'
 * and start/end are token indexes (inclusive).
 */
export function findNumbers(tokens) {
  const out = [];
  let i = 0;
  while (i < tokens.length) {
    const first = info(tokens[i]);
    if (!first) {
      i++;
      continue;
    }
    let j = i;
    let total = 0;
    let cur = 0;
    let adj = 0;
    let last = null;
    let consumedVal = false;
    while (j < tokens.length) {
      const inf = info(tokens[j]);
      if (!inf) break;
      if (inf.kind === 'adj') {
        if (last && last.kind === 'val') break;
        adj += inf.v;
        last = inf;
        j++;
        continue;
      }
      if (inf.kind === 'val') {
        if (last && last.kind === 'val') {
          const p = last.v;
          const join =
            !inf.digit && !last.digit &&
            ((p >= 100 && p % 100 === 0 && inf.v < 100) || (p >= 20 && p < 100 && p % 10 === 0 && inf.v < 10));
          if (!join) break;
        }
        cur += inf.v + adj;
        adj = 0;
        last = inf;
        consumedVal = true;
        j++;
        continue;
      }
      // multiplier
      if (last && last.kind === 'mult' && inf.v <= last.v) break; // "sau sau"
      if (cur === 0) cur = 1 + adj;
      adj = 0;
      if (inf.v === 100) cur = cur * 100;
      else {
        total += cur * inf.v;
        cur = 0;
      }
      last = inf;
      consumedVal = true;
      j++;
    }
    if (!consumedVal) {
      i = Math.max(j, i + 1);
      continue;
    }
    const value = total + cur;
    const span = j - i;
    const unit = unitAfter(tokens, j);
    if (span === 1 && !first.digit && first.kind === 'val' && AMBIGUOUS.has(tokens[i].key) && !unit) {
      i++;
      continue;
    }
    // Strip an adjective that was consumed but never applied (e.g. trailing "sava")
    out.push({
      value: unit === 'days' ? Math.round(value * 100) / 100 : Math.round(value),
      start: i,
      end: j - 1,
      kind: unit === 'days' || unit === 'date' || unit === 'time' ? unit : 'money',
    });
    i = j;
  }
  return out;
}

/** Convenience: parse a whole string to the first number found (or null). */
export function parseNumber(tokens) {
  const n = findNumbers(tokens);
  return n.length ? n[0].value : null;
}
