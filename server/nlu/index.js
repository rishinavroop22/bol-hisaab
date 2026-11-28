// understand(text, lang, context, employers) -> { intent, slots, confidence, missing, warnings, entry, ... }
// Pure and synchronous: runs on the server and, as an offline fallback, in the browser.
import { tokenize, keyText, rx } from './normalize.js';
import { findNumbers } from './numbers.js';
import { findDate, todayISO, relOf } from './dates.js';
import { findEmployer, nameFromAnswer } from './employers.js';
import { KW, RX, categoryAt, paidCue, baseIntent } from './intents.js';
import { checkEntry } from '../ledger/checks.js';

export { tokenize } from './normalize.js';
export { findNumbers } from './numbers.js';
export { todayISO } from './dates.js';

const YESNO_AWAITS = new Set(['confirm', 'employer_confirm', 'employer_suggest', 'undo_confirm', 'check_overpaid', 'check_unusual', 'check_unusual_total', 'nudge_remind']);
const SLOT_AWAITS = new Set(['employer', 'amount_due', 'amount_paid', 'amount_advance', 'amount_kind', 'which', 'which_amount', 'date', 'query_employer']);
const ENGLISH_KW = /^(due|wage|vage|rate|salary|get|got|received|recieved|paid|given|gave|pay|payment|advance|balance|remaining|pending|should)$/;
const LOG_TYPES = { LOG_WORK: 'work', LOG_PAYMENT: 'payment', LOG_ADVANCE: 'advance' };
const STRONG = new Set(['HELP', 'UNDO_LAST', 'SHARE_STATEMENT', 'REMIND', 'QUERY_TOTAL', 'WEEKLY_SUMMARY']);

/** Parse a sentence into tokens, numbers, date, employer, fraction. */
export function parse(text, today, employers = []) {
  const tokens = tokenize(text);
  const nums = findNumbers(tokens);
  const used = new Set();
  nums.forEach((n) => {
    for (let i = n.start; i <= n.end; i++) used.add(i);
  });
  tokens.forEach((t, i) => {
    if (!t.sep && categoryAt(tokens, i)) used.add(i);
  });
  const employer = findEmployer(tokens, employers, used);
  const kt = keyText(tokens);
  // "poore paise mil gaye" / "pura mila" / "sab mil gaya": paid in full (not a day fraction)
  const paidFull = FULL_PAID.test(kt);
  const ktForDay = kt.replace(FULL_PAID_G, ' ');
  let fraction = null;
  if (RX.half.test(ktForDay)) fraction = 0.5;
  else if (RX.full.test(ktForDay)) fraction = 1;
  const dayNum = nums.find((n) => n.kind === 'days');
  const p = {
    text,
    tokens,
    kt,
    nums,
    moneyNums: nums.filter((n) => n.kind === 'money'),
    employer,
    fraction,
    days: dayNum ? dayNum.value : null,
    date: findDate(tokens, nums, today),
    questionMark: /[?？]/.test(text),
    wordCount: tokens.filter((t) => !t.sep).length,
    paidFull,
  };
  p.amounts = assignAmounts(p);
  return p;
}

const FULL_PAID_BODY =
  '(?:pure|pura|puri|sare|sara|sari|sab|sabhi|full|poora)(?: (?:ke ke|ka ka))?(?: (?:paise|paisa|pese|rupaye|rupye|payment|pement|hisab|amount|mazduri|majduri))?(?: (?:ke|ka))? (?:mil|mila|mile|mili|mil gaya|mil gaye|mil gae|mil gai|mil gayi|de diye|de die|de diya|de dia|diye|die|diya|dia|paid|pay|ho gaya|chuka|chukaya|chuka diya)';
const FULL_PAID = rx(FULL_PAID_BODY);
const FULL_PAID_G = new RegExp('(?:^| )(?:' + FULL_PAID_BODY + ')(?= |$)', 'g');

/** Label every money number as due / paid / advance / balance (or unlabeled) using nearby keywords. */
export function assignAmounts(p) {
  const { tokens } = p;
  const res = { due: [], paid: [], advance: [], balance: [], unlabeled: [] };
  const numAt = new Set();
  p.nums.forEach((n) => {
    for (let i = n.start; i <= n.end; i++) numAt.add(i);
  });
  const catAt = (i) => {
    const t = tokens[i];
    if (!t || t.sep) return null;
    const c = categoryAt(tokens, i);
    if (c) return c;
    // "600 mein se 400" -> 600 is the total due
    if (/^(men|mein|me|main|mai)$/.test(t.key) && tokens[i + 1] && tokens[i + 1].key === 'se') return 'due';
    if (/^(lo|ralli|alli|nalli|rali|ali|lona)$/.test(t.key)) return 'due';
    return null;
  };
  const scan = (from, step, limit) => {
    let seen = 0;
    for (let i = from; i >= 0 && i < tokens.length && seen < limit; i += step) {
      const t = tokens[i];
      if (t.sep || numAt.has(i)) return null;
      if (KW.boundary.test(t.key)) return null;
      const c = catAt(i);
      if (c) return { cat: c, eng: ENGLISH_KW.test(t.key) };
      // "500 nahi diye": skip the negation so the paid word (marked as unpaid) is reached
      if (/^(nahin|nahi|nai|nhi)$/.test(t.key)) continue;
      if (KW.filler.test(t.key)) continue;
      seen++;
    }
    return null;
  };
  for (const n of p.moneyNums) {
    const fwd = scan(n.end + 1, 1, 3);
    const back = scan(n.start - 1, -1, 3);
    // English puts the word before the number ("wage 600, received 500"); Hindi after ("600 banta, 400 mila")
    const hit = fwd && fwd.eng && back ? back : fwd || back;
    (hit ? res[hit.cat] : res.unlabeled).push(n.value);
  }
  return res;
}

function extractSlots(p, intent, ctx) {
  const s = {};
  if (p.employer) s.employer = p.employer;
  if (p.date.explicit) {
    s.date = p.date.date;
    s.dateRel = p.date.rel;
  }
  if (p.days != null) s.day_fraction = p.days;
  else if (p.fraction != null) s.day_fraction = p.fraction;

  const a = p.amounts || assignAmounts(p);
  const type = LOG_TYPES[intent] || (ctx.pending && ctx.pending.type) || null;
  const zero = RX.zero.test(p.kt);
  const awaiting = ctx.awaiting;

  if (awaiting === 'amount_kind' && ctx.unlabeled != null) {
    if (a.paid.length || paidCue(p.tokens)) s.amount_paid = ctx.unlabeled;
    else if (a.due.length || p.tokens.some((t) => KW.due.test(t.key))) s.amount_due = ctx.unlabeled;
    return s;
  }

  const all = [...a.due, ...a.paid, ...a.advance, ...a.unlabeled];
  if (type === 'work') {
    if (a.due.length) s.amount_due = a.due[0];
    if (a.paid.length) s.amount_paid = a.paid[0];
    const unl = [...a.unlabeled];
    if (awaiting === 'amount_due' && s.amount_due == null && unl.length) s.amount_due = unl.shift();
    if (awaiting === 'amount_paid' && s.amount_paid == null && unl.length) s.amount_paid = unl.shift();
    if (s.amount_due == null && s.amount_paid == null && unl.length >= 2) {
      s.amount_due = unl.shift();
      s.amount_paid = unl.shift();
    } else if (unl.length) {
      if (intent === 'CORRECTION' && s.amount_due == null && s.amount_paid == null) {
        s.amount_unlabeled = unl[0];
      } else if (s.amount_due == null && s.amount_paid != null) s.amount_due = unl[0];
      else if (s.amount_paid == null && s.amount_due != null) s.amount_paid = unl[0];
      else if (s.amount_due == null) {
        if (paidCue(p.tokens) && intent !== 'CORRECTION') s.amount_paid = unl[0];
        else s.amount_due = unl[0];
      }
    }
    if (s.amount_paid == null && a.balance.length && s.amount_due != null) {
      s.amount_paid = Math.max(0, s.amount_due - a.balance[0]);
    }
    // "400 diye, 200 baaki" -> due 600
    if (s.amount_due == null && s.amount_paid != null && a.balance.length) s.amount_due = s.amount_paid + a.balance[0];
    if (s.amount_paid == null && a.balance.length) s.amount_balance = a.balance[0];
    if (p.paidFull && s.amount_paid == null) s.paid_full = true;
    if (s.amount_paid == null && zero && (awaiting === 'amount_paid' || intent === 'LOG_WORK' || intent === 'CORRECTION')) {
      s.amount_paid = 0;
    }
    if (a.advance.length) s.amount_advance_extra = a.advance[0];
  } else if (type === 'payment') {
    // never take a "baaki" / "nahi diye" amount as paid
    const v = a.paid[0] ?? a.unlabeled[0] ?? a.due[0];
    if (v != null) s.amount_paid = v;
  } else if (type === 'advance') {
    const v = a.advance[0] ?? a.unlabeled[0] ?? a.paid[0] ?? a.due[0];
    if (v != null) s.amount_advance = v;
  } else if (all.length) {
    s.amount_unlabeled = all[0];
  } else if (a.balance.length) {
    s.stated_balance = a.balance[0];
  }
  return s;
}

export function newEntry(type, today) {
  return {
    type,
    employer: null,
    date: today,
    dateRel: 'today',
    day_fraction: type === 'work' ? 1 : null,
    amount_due: null,
    amount_paid: null,
    amount_advance: null,
    paidFull: false,
    balanceStated: null,
    dueDefaulted: false,
    defaultWage: null,
    acks: {},
    transcripts: [],
  };
}

function applySlots(entry, s) {
  const e = JSON.parse(JSON.stringify(entry));
  if (s.employer) {
    e.employer = { ...s.employer };
    if (e.dueDefaulted) {
      e.amount_due = null;
      e.dueDefaulted = false;
    }
    delete e.acks.employer;
  }
  if (s.date) {
    e.date = s.date;
    e.dateRel = s.dateRel;
  }
  if (s.day_fraction != null && e.type === 'work') {
    e.day_fraction = s.day_fraction;
    if (e.dueDefaulted) {
      e.amount_due = null;
      e.dueDefaulted = false;
    }
  }
  if (s.amount_due != null) {
    e.amount_due = s.amount_due;
    e.dueDefaulted = false;
    delete e.acks.unusual;
    delete e.acks.overpaid;
  }
  if (s.amount_paid != null) {
    e.amount_paid = s.amount_paid;
    e.paidFull = false;
    e.balanceStated = null;
    delete e.acks.overpaid;
  } else if (s.paid_full) {
    e.paidFull = true;
    e.balanceStated = null;
    e.amount_paid = null;
  } else if (s.amount_balance != null) {
    e.balanceStated = s.amount_balance;
    e.paidFull = false;
    e.amount_paid = null;
  }
  if (s.amount_advance != null) e.amount_advance = s.amount_advance;
  return e;
}

/** Fill defaults, compute what is still missing, run sanity checks. */
export function finalize(entry, employers = [], opts = {}) {
  const e = JSON.parse(JSON.stringify(entry));
  if (e.type === 'work') {
    if (e.day_fraction == null) e.day_fraction = 1;
    if (e.amount_due == null && e.employer && e.employer.id != null && (e.employer.match === 'exact' || e.acks.employer)) {
      const emp = employers.find((x) => x.id === e.employer.id);
      if (emp && emp.daily_wage) {
        e.amount_due = Math.round(emp.daily_wage * e.day_fraction);
        e.dueDefaulted = true;
        e.defaultWage = emp.daily_wage;
      }
    }
    if (e.amount_due != null && e.paidFull) e.amount_paid = e.amount_due;
    else if (e.amount_due != null && e.balanceStated != null) e.amount_paid = Math.max(0, e.amount_due - e.balanceStated);
  }
  const missing = [];
  if (!e.employer) missing.push('employer');
  else if (e.employer.match === 'similar' && !e.acks.employer) missing.push('employer_confirm');
  if (e.type === 'work') {
    if (e.amount_due == null) missing.push('amount_due');
    if (e.amount_paid == null) missing.push('amount_paid');
  } else if (e.type === 'payment') {
    if (e.amount_paid == null) missing.push('amount_paid');
  } else if (e.type === 'advance') {
    if (e.amount_advance == null) missing.push('amount_advance');
  }
  const warnings = missing.length ? [] : checkEntry(e, opts);
  return { entry: e, missing, warnings };
}

function confidenceOf(intent, p, slots, ctx) {
  let c;
  switch (intent) {
    case 'UNKNOWN':
      c = 0.2;
      break;
    case 'LOG_WORK':
    case 'LOG_PAYMENT':
    case 'LOG_ADVANCE':
      c = 0.55 + (slots.employer ? 0.15 : 0) + (p.moneyNums.length ? 0.15 : 0) + (p.date.explicit ? 0.05 : 0);
      break;
    case 'CORRECTION':
      c = Object.keys(slots).length ? 0.85 : 0.5;
      break;
    case 'QUERY_BALANCE':
      c = slots.employer ? 0.9 : 0.75;
      break;
    default:
      c = 0.9;
  }
  const asr = Number(ctx.asrConfidence);
  if (asr > 0 && asr <= 1) c = 0.65 * c + 0.35 * asr;
  return Math.round(Math.min(c, 0.99) * 100) / 100;
}

/**
 * Main entry point.
 * @param text      what the recogniser heard
 * @param lang      'hi' | 'te' | 'kn'
 * @param ctx       dialog context { awaiting, pending, lastEmployer, suggestEmployer, unlabeled, queryIntent, today, asrConfidence }
 * @param employers saved employers [{ id, name, name_key, daily_wage }]
 * @param opts      { minWage }
 */
export function understand(text, lang = 'hi', ctx = {}, employers = [], opts = {}) {
  ctx = ctx || {};
  const today = todayISO(ctx.today);
  const p = parse(text, today, employers);
  const awaiting = ctx.awaiting || null;
  const pending = ctx.pending || null;
  const has = (k) => RX[k].test(p.kt);
  const base = baseIntent(p);
  let intent = base;
  let slots;
  let entry = null;
  let reask = null;
  const out = { lang, source: 'rules', text };

  if (awaiting && YESNO_AWAITS.has(awaiting)) {
    const yes = has('yes');
    const no = has('no') && !(RX.zero.test(p.kt) && awaiting !== 'confirm');
    slots = extractSlots(p, pending ? 'CORRECTION' : base, ctx);
    const askedWho = awaiting === 'employer_suggest' || awaiting === 'employer_confirm';
    if (askedWho && pending && !yes && !no && !slots.employer) {
      // "Verma ji ke liye?" -> "Sharma ji" : a different name is an answer, not noise
      const used = new Set(p.nums.flatMap((n) => range(n.start, n.end)));
      const emp = nameFromAnswer(p.tokens, employers, used);
      if (emp) slots.employer = emp;
    }
    const slotInfo = ['employer', 'date', 'day_fraction', 'amount_due', 'amount_paid', 'amount_advance', 'amount_unlabeled', 'amount_balance', 'paid_full'].some((k) => slots[k] != null);
    const newType = LOG_TYPES[base];
    if (STRONG.has(base) || (newType && pending && newType !== pending.type && p.moneyNums.length && p.employer && !no)) {
      intent = base;
    } else if (pending && slotInfo && (awaiting === 'confirm' || awaiting.startsWith('check_') || askedWho || no)) {
      intent = 'CORRECTION';
    } else if (no) intent = 'CONFIRM_NO';
    else if (yes) intent = 'CONFIRM_YES';
    else if (base === 'UNKNOWN' && p.wordCount <= 2) intent = 'UNKNOWN';

    if (pending && intent === 'CONFIRM_YES') {
      entry = JSON.parse(JSON.stringify(pending));
      if (awaiting === 'employer_confirm') entry.acks.employer = true;
      if (awaiting === 'employer_suggest' && ctx.suggestEmployer) entry.employer = { ...ctx.suggestEmployer, match: 'exact' };
      if (awaiting.startsWith('check_')) entry.acks[awaiting.slice(6)] = true;
    } else if (pending && intent === 'CONFIRM_NO' && awaiting === 'employer_confirm' && pending.employer) {
      entry = JSON.parse(JSON.stringify(pending));
      entry.employer = { ...entry.employer, id: null, name: entry.employer.spoken, match: 'new' };
      intent = 'CORRECTION';
    } else if (pending && intent === 'CONFIRM_NO' && awaiting === 'employer_suggest') {
      entry = JSON.parse(JSON.stringify(pending));
      entry.noSuggest = true;
      intent = 'CORRECTION';
    }
  } else if (awaiting && SLOT_AWAITS.has(awaiting)) {
    // a stated "200 baaki" / "200 nahi mile" while filling an entry is an answer, not a balance question
    const statedAnswer = base === 'QUERY_BALANCE' && pending && p.moneyNums.length > 0;
    if (STRONG.has(base) || (base === 'QUERY_BALANCE' && !statedAnswer && awaiting !== 'query_employer' && awaiting !== 'employer')) {
      intent = base;
    } else if (awaiting === 'query_employer') {
      intent = ctx.queryIntent || 'QUERY_BALANCE';
      slots = {};
      const used = new Set(p.nums.flatMap((n) => range(n.start, n.end)));
      const emp = p.employer || nameFromAnswer(p.tokens, employers, used);
      if (emp) slots.employer = emp;
    } else if (awaiting === 'which') {
      slots = extractSlots(p, 'CORRECTION', ctx);
      const slotInfo = Object.keys(slots).length > 0;
      intent = 'CORRECTION';
      if (!slotInfo) {
        if (has('nameWord')) reask = 'employer';
        else if (has('moneyWord')) reask = 'which_amount';
        else if (has('dayWord')) reask = 'date';
        else if (has('no') || has('skip')) intent = 'CONFIRM_NO';
        else intent = 'UNKNOWN';
      }
    } else if (LOG_TYPES[base] && p.employer && p.moneyNums.length && (!pending || LOG_TYPES[base] !== pending.type)) {
      intent = base;
    } else {
      intent = 'CORRECTION';
      slots = extractSlots(p, 'CORRECTION', ctx);
      if (awaiting === 'employer' && !slots.employer) {
        const used = new Set(p.nums.flatMap((n) => range(n.start, n.end)));
        const emp = nameFromAnswer(p.tokens, employers, used);
        if (emp) slots.employer = emp;
      }
      if (awaiting === 'date' && !slots.date && p.date.explicit) {
        slots.date = p.date.date;
        slots.dateRel = p.date.rel;
      }
      if (awaiting === 'amount_advance' && slots.amount_advance == null && slots.amount_unlabeled != null) {
        slots.amount_advance = slots.amount_unlabeled;
        delete slots.amount_unlabeled;
      }
      if (!Object.keys(slots).length) intent = has('no') && !RX.zero.test(p.kt) ? 'CONFIRM_NO' : 'UNKNOWN';
    }
  }

  if (!slots) slots = extractSlots(p, intent, ctx);
  if (intent === 'CORRECTION' && slots.amount_unlabeled != null && pending && pending.type !== 'work') {
    if (pending.type === 'payment') slots.amount_paid = slots.amount_unlabeled;
    else slots.amount_advance = slots.amount_unlabeled;
    delete slots.amount_unlabeled;
  }
  if (intent === 'CORRECTION' && awaiting === 'employer' && has('nameWord') && !slots.employer) reask = 'employer';
  if (intent === 'CORRECTION' && !pending) intent = base === 'UNKNOWN' ? 'UNKNOWN' : base;

  // Build / update the pending entry
  if (LOG_TYPES[intent]) {
    entry = applySlots(newEntry(LOG_TYPES[intent], today), slots);
    if (slots.date) entry.dateRel = slots.dateRel || relOf(slots.date, today);
  } else if (intent === 'CORRECTION' && pending) {
    entry = applySlots(entry || pending, slots);
  }
  if (entry) {
    entry.transcripts = [...(entry.transcripts || []), text].slice(-6);
    const f = finalize(entry, employers, opts);
    entry = f.entry;
    out.missing = f.missing;
    out.warnings = f.warnings;
    if (f.missing[0] === 'employer' && ctx.lastEmployer && !entry.noSuggest) out.suggestEmployer = ctx.lastEmployer;
  } else {
    out.missing = [];
    out.warnings = [];
    if (['QUERY_BALANCE', 'SHARE_STATEMENT', 'REMIND'].includes(intent) && !slots.employer) out.missing = ['employer'];
  }
  if (intent === 'WEEKLY_SUMMARY') slots.period = 'week';

  out.intent = intent;
  out.slots = slots;
  out.entry = entry;
  out.reask = reask;
  out.confidence = confidenceOf(intent, p, slots, ctx);
  return out;
}

function range(a, b) {
  const r = [];
  for (let i = a; i <= b; i++) r.push(i);
  return r;
}

/** Try several recogniser alternatives and keep the most confident parse. */
export function understandBest(candidates, lang, ctx, employers, opts) {
  let best = null;
  for (const c of candidates) {
    if (!c || !c.text) continue;
    const r = understand(c.text, lang, { ...ctx, asrConfidence: c.confidence }, employers, opts);
    if (!best || r.confidence > best.confidence + 0.001) best = r;
  }
  return best || understand('', lang, ctx, employers, opts);
}
