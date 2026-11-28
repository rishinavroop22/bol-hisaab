// Run: npm test   (uses Node's built-in test runner, no extra dependencies)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { understand } from '../server/nlu/index.js';
import { tokenize } from '../server/nlu/normalize.js';
import { findNumbers } from '../server/nlu/numbers.js';
import { jaroWinkler, bestMatch } from '../server/nlu/employers.js';
import { readBack } from '../server/speech/responses.js';
import { toCanonicalSentence, validate } from '../server/nlu/llm.js';

const TODAY = '2026-11-29'; // a Sunday
const EMPS = [
  { id: 1, name: 'Verma ji', name_key: 'verma', daily_wage: 600 },
  { id: 2, name: 'Sharma ji', name_key: 'sharma', daily_wage: 500 },
  { id: 3, name: 'Reddy garu', name_key: 'redy', daily_wage: 700 },
];
const ctx = (extra = {}) => ({ today: TODAY, ...extra });
const u = (text, extra = {}, lang = 'hi') => understand(text, lang, ctx(extra), EMPS);
const num = (s) => findNumbers(tokenize(s)).map((n) => n.value);

// ---------- Numbers ----------
const NUMBER_CASES = [
  ['600', 600], ['1,200', 1200], ['₹400', 400], ['do sau', 200], ['paanch sau pachas', 550],
  ['dhai hazaar', 2500], ['dedh sau', 150], ['saadhe teen sau', 350], ['sava sau', 125],
  ['paune do sau', 175], ['five hundred', 500], ['one thousand two hundred', 1200],
  ['दो हज़ार', 2000], ['डेढ़ सौ', 150], ['साढ़े तीन सौ', 350], ['ढाई हजार', 2500],
  ['aaru vandalu', 600], ['rendu velu', 2000], ['ainooru', 500], ['eradu saavira', 2000],
  ['१२००', 1200],
];
for (const [s, v] of NUMBER_CASES) {
  test(`number: "${s}" = ${v}`, () => assert.equal(num(s)[0], v));
}
test('number: "do" alone is not a number ("hata do")', () => assert.deepEqual(num('pichla hata do'), []));
test('number: "ke saath" is not 60', () => assert.deepEqual(num('bhai ke saath gaya'), []));
test('number: two separate amounts', () => assert.deepEqual(num('600 banta tha 400 mila'), [600, 400]));

// ---------- LOG_WORK ----------
test('work: full spec sentence', () => {
  const r = u('Aaj Verma ji ki site pe poora din kaam kiya, 600 banta tha, 400 mila');
  assert.equal(r.intent, 'LOG_WORK');
  assert.equal(r.entry.employer.id, 1);
  assert.equal(r.entry.date, TODAY);
  assert.equal(r.entry.day_fraction, 1);
  assert.equal(r.entry.amount_due, 600);
  assert.equal(r.entry.amount_paid, 400);
  assert.deepEqual(r.missing, []);
});
test('work: same sentence in Devanagari', () => {
  const r = u('आज वर्मा जी की साइट पे पूरा दिन काम किया, 600 बनता था, 400 मिला');
  assert.equal(r.intent, 'LOG_WORK');
  assert.equal(r.entry.employer.id, 1);
  assert.equal(r.entry.amount_due, 600);
  assert.equal(r.entry.amount_paid, 400);
});
test('work: kal + aadha din, defaults due from daily wage', () => {
  const r = u('Kal Sharma ji ke yahan aadha din, 300 mile');
  assert.equal(r.intent, 'LOG_WORK');
  assert.equal(r.entry.date, '2026-11-28');
  assert.equal(r.entry.day_fraction, 0.5);
  assert.equal(r.entry.amount_paid, 300);
  assert.equal(r.entry.amount_due, 250);
  assert.equal(r.entry.dueDefaulted, true);
});
test('work: "600 mein se 400 mila"', () => {
  const r = u('verma ji ke yahan kaam kiya 600 mein se 400 mila');
  assert.equal(r.entry.amount_due, 600);
  assert.equal(r.entry.amount_paid, 400);
});
test('work: balance given instead of paid ("600 banta tha 200 baaki")', () => {
  const r = u('verma ji ke yahan kaam kiya 600 banta tha 200 baaki');
  assert.equal(r.entry.amount_paid, 400);
});
test('work: compound Hindi numbers in a sentence', () => {
  const r = u('Gupta ji ke yahan kaam kiya saadhe teen sau banta tha dedh sau mila');
  assert.equal(r.entry.amount_due, 350);
  assert.equal(r.entry.amount_paid, 150);
  assert.equal(r.entry.employer.match, 'new');
});
test('work: "kuch nahi mila" means paid 0', () => {
  const r = u('parson sharma ji ke yahan poora din kaam kiya 500 banta tha kuch nahi mila');
  assert.equal(r.entry.amount_paid, 0);
  assert.equal(r.entry.date, '2026-11-27');
});
test('work: weekday + number of days', () => {
  const r = u('somvar ko verma ji ke yahan do din kaam kiya 1200 banta tha 1000 mila');
  assert.equal(r.entry.date, '2026-11-23');
  assert.equal(r.entry.day_fraction, 2);
});
test('work: "2 tarikh"', () => {
  const r = u('2 tarikh ko sharma ji ke yahan kaam kiya 500 banta tha 500 mila');
  assert.equal(r.entry.date, '2026-11-02');
  assert.equal(r.entry.amount_due, 500);
});
test('work: missing paid -> asks for amount_paid', () => {
  const r = u('aaj gupta ji ke yahan kaam kiya 600 banta tha');
  assert.deepEqual(r.missing, ['amount_paid']);
});
test('work: missing employer -> asks employer, suggests last one', () => {
  const r = u('aaj poora din kaam kiya 600 banta tha 400 mila', { lastEmployer: { id: 1, name: 'Verma ji' } });
  assert.equal(r.missing[0], 'employer');
  assert.equal(r.suggestEmployer.name, 'Verma ji');
});
test('work: Telugu sentence', () => {
  const r = u('ఈ రోజు వర్మ గారి దగ్గర పని చేశాను, 600 రావాలి, 400 వచ్చాయి', {}, 'te');
  assert.equal(r.intent, 'LOG_WORK');
  assert.equal(r.entry.employer.id, 1);
  assert.equal(r.entry.amount_due, 600);
  assert.equal(r.entry.amount_paid, 400);
});
test('work: Kannada sentence', () => {
  const r = u('ಇವತ್ತು ವರ್ಮ ಅವರ ಹತ್ತಿರ ಕೆಲಸ ಮಾಡಿದೆ, 600 ಬರಬೇಕು, 400 ಸಿಕ್ಕಿತು', {}, 'kn');
  assert.equal(r.intent, 'LOG_WORK');
  assert.equal(r.entry.employer.id, 1);
  assert.equal(r.entry.amount_paid, 400);
});

// ---------- Payment / advance ----------
test('payment: "Verma ji ne aaj 1000 diye"', () => {
  const r = u('Verma ji ne aaj 1000 diye');
  assert.equal(r.intent, 'LOG_PAYMENT');
  assert.equal(r.entry.amount_paid, 1000);
});
test('payment: "Sharma ji se baaki 500 mil gaye"', () => {
  const r = u('Sharma ji se baaki 500 mil gaye');
  assert.equal(r.intent, 'LOG_PAYMENT');
  assert.equal(r.entry.employer.id, 2);
  assert.equal(r.entry.amount_paid, 500);
});
test('payment: Devanagari', () => {
  const r = u('वर्मा जी ने आज हज़ार रुपये दिए');
  assert.equal(r.intent, 'LOG_PAYMENT');
  assert.equal(r.entry.amount_paid, 1000);
});
test('advance: "Verma ji se 2000 advance liya"', () => {
  const r = u('Verma ji se 2000 advance liya');
  assert.equal(r.intent, 'LOG_ADVANCE');
  assert.equal(r.entry.amount_advance, 2000);
});
test('advance: udhaar', () => {
  const r = u('sharma ji se paanch sau udhaar liya');
  assert.equal(r.intent, 'LOG_ADVANCE');
  assert.equal(r.entry.amount_advance, 500);
});

// ---------- Queries ----------
const QUERY_CASES = [
  ['Verma ji se kitna lena hai?', 'QUERY_BALANCE', 1],
  ['Verma ji ka hisaab batao', 'QUERY_BALANCE', 1],
  ['शर्मा जी से कितना बाकी है', 'QUERY_BALANCE', 2],
  ['Sab milake kitna baaki hai?', 'QUERY_TOTAL'],
  ['Kul kitna lena hai?', 'QUERY_TOTAL'],
  ['Is hafte kitna kamaya?', 'WEEKLY_SUMMARY'],
  ['Verma ji ko hisaab bhejo', 'SHARE_STATEMENT', 1],
  ['Verma ji ko yaad dilao', 'REMIND', 1],
  ['Pichla hatao', 'UNDO_LAST'],
  ['Galat ho gaya, last wala cancel karo', 'UNDO_LAST'],
  ['Kya bol sakta hoon?', 'HELP'],
  ['Madad', 'HELP'],
  ['Haan', 'CONFIRM_YES'],
  ['Sahi hai', 'CONFIRM_YES'],
  ['Theek hai', 'CONFIRM_YES'],
  ['Avunu', 'CONFIRM_YES'],
  ['Nahi', 'CONFIRM_NO'],
  ['Galat', 'CONFIRM_NO'],
  ['Kaadu', 'CONFIRM_NO'],
  ['వర్మ గారి నుండి ఎంత రావాలి', 'QUERY_BALANCE', 1],
  ['ವರ್ಮ ಅವರಿಂದ ಎಷ್ಟು ಬರಬೇಕು', 'QUERY_BALANCE', 1],
  ['blah blah something', 'UNKNOWN'],
];
for (const [s, intent, emp] of QUERY_CASES) {
  test(`intent: "${s}" -> ${intent}`, () => {
    const r = u(s);
    assert.equal(r.intent, intent);
    if (emp) assert.equal(r.slots.employer && r.slots.employer.id, emp);
  });
}

// ---------- Corrections in context ----------
const base = () => u('Aaj Verma ji ki site pe poora din kaam kiya, 600 banta tha, 400 mila').entry;
test('correction: "Nahi, 500 mila" changes only amount_paid', () => {
  const r = u('Nahi, 500 mila', { awaiting: 'confirm', pending: base() });
  assert.equal(r.intent, 'CORRECTION');
  assert.equal(r.entry.amount_paid, 500);
  assert.equal(r.entry.amount_due, 600);
  assert.equal(r.entry.employer.id, 1);
});
test('correction: "Naam Sharma ji hai"', () => {
  const r = u('Naam Sharma ji hai', { awaiting: 'confirm', pending: base() });
  assert.equal(r.intent, 'CORRECTION');
  assert.equal(r.entry.employer.id, 2);
  assert.equal(r.entry.amount_paid, 400);
});
test('correction: "Aadha din tha"', () => {
  const r = u('Aadha din tha', { awaiting: 'confirm', pending: base() });
  assert.equal(r.entry.day_fraction, 0.5);
});
test('correction: plain "nahi" during confirm is CONFIRM_NO', () => {
  assert.equal(u('nahi', { awaiting: 'confirm', pending: base() }).intent, 'CONFIRM_NO');
});
test('correction: "haan" during confirm is CONFIRM_YES', () => {
  assert.equal(u('haan sahi hai', { awaiting: 'confirm', pending: base() }).intent, 'CONFIRM_YES');
});
test('slot: answering "kuch nahi" to "kitna mila?" gives 0', () => {
  const p = { ...base(), amount_paid: null };
  const r = u('kuch nahi', { awaiting: 'amount_paid', pending: p });
  assert.equal(r.entry.amount_paid, 0);
  assert.deepEqual(r.missing, []);
});
test('slot: answering employer name alone', () => {
  const p = u('aaj kaam kiya 600 banta tha 400 mila').entry;
  const r = u('Sharma', { awaiting: 'employer', pending: p });
  assert.equal(r.entry.employer.id, 2);
});
test('slot: a different name answers "Verma ji ke liye?"', () => {
  const p = u('aaj kaam kiya 600 banta tha 400 mila', { lastEmployer: EMPS[0] }).entry;
  const r = u('Sharma ji', { awaiting: 'employer_suggest', pending: p, suggestEmployer: EMPS[0] });
  assert.equal(r.intent, 'CORRECTION');
  assert.equal(r.entry.employer.id, 2);
});
test('slot: bare number correction on work asks which amount', () => {
  const r = u('nahi 500', { awaiting: 'confirm', pending: base() });
  assert.equal(r.slots.amount_unlabeled, 500);
});
test('slot: amount_kind answer', () => {
  const r = u('mila', { awaiting: 'amount_kind', pending: base(), unlabeled: 500 });
  assert.equal(r.entry.amount_paid, 500);
});
test('checks: overpaid warning', () => {
  const r = u('verma ji ke yahan kaam kiya 600 banta tha 900 mila');
  assert.equal(r.warnings[0].kind, 'overpaid');
});
test('checks: unusual amount warning', () => {
  const r = u('verma ji ke yahan kaam kiya 9000 banta tha 400 mila');
  assert.ok(r.warnings.some((w) => w.kind === 'unusual'));
});
test('checks: minimum wage hint', () => {
  const r = understand('verma ji ke yahan kaam kiya 300 banta tha 300 mila', 'hi', ctx(), EMPS, { minWage: 450 });
  assert.ok(r.warnings.some((w) => w.kind === 'minwage'));
});
test('checks: ack removes the overpaid warning', () => {
  const p = u('verma ji ke yahan kaam kiya 600 banta tha 900 mila').entry;
  const r = u('haan', { awaiting: 'check_overpaid', pending: p });
  assert.equal(r.warnings.length, 0);
});

// ---------- Employer fuzzy matching ----------
for (const spoken of ['verma ji', 'varma ji', 'Verma Ji', 'वर्मा जी']) {
  test(`employer: "${spoken}" matches Verma ji`, () => {
    const r = u(`${spoken} se kitna lena hai`);
    assert.equal(r.slots.employer.id, 1);
  });
}
test('employer: similar name asks "wahi purane wale?"', () => {
  const r = u('vermani ji ke yahan kaam kiya 600 banta tha 400 mila');
  assert.equal(r.entry.employer.match, 'similar');
  assert.deepEqual(r.missing, ['employer_confirm']);
});
test('employer: jaro-winkler sanity', () => {
  assert.ok(jaroWinkler('varma', 'verma') >= 0.85);
  assert.ok(jaroWinkler('gupta', 'verma') < 0.65);
  assert.equal(bestMatch('sharma', EMPS).employer.id, 2);
});

// ---------- Read-back + LLM canonicalisation ----------
test('read-back matches the spec wording', () => {
  const s = readBack('hi', base(), TODAY);
  assert.equal(s, 'Verma ji, aaj, poora din. 600 mein se 400 mila, 200 baaki. Sahi hai?');
});
test('LLM output is validated and re-parsed by rules', () => {
  const v = validate({ intent: 'LOG_WORK', employer: 'Verma', date: 'today', day_fraction: 1, amount_due: 600, amount_paid: 400 });
  const r = u(toCanonicalSentence(v));
  assert.equal(r.entry.amount_due, 600);
  assert.equal(r.entry.amount_paid, 400);
  assert.equal(validate({ intent: 'DROP TABLE' }), null);
});

// ---------- Money correctness (unpaid vs paid) ----------
const amounts = (r) => r.entry && [r.entry.type, r.entry.amount_due, r.entry.amount_paid];

// 1. "baaki / lena hai / bacha" next to a number is unpaid, never paid
for (const s of ['Verma ji ka 200 baaki hai', 'Verma ji ka 200 baki hai', 'वर्मा जी का 200 बाकी है', 'Verma ji ka 200 lena hai', 'Verma ji se 300 bacha hai', 'Verma ji ka 200 dena hai']) {
  test(`unpaid: "${s}" is a balance statement, not a payment`, () => {
    const r = u(s);
    assert.equal(r.intent, 'QUERY_BALANCE');
    assert.equal(r.entry, null);
    assert.equal(r.slots.employer.id, 1);
    assert.ok(r.slots.stated_balance > 0);
  });
}
test('unpaid: "400 diye 200 baaki" -> payment of 400 only', () => {
  const r = u('Verma ji ne 400 diye 200 baaki');
  assert.deepEqual(amounts(r), ['payment', null, 400]);
});
test('unpaid: work + "400 diye 200 baaki" -> due 600, paid 400', () => {
  assert.deepEqual(amounts(u('Verma ji ke yahan kaam kiya, 400 diye 200 baaki')), ['work', 600, 400]);
});
test('unpaid: work + only "200 baaki" -> paid = due - 200', () => {
  assert.deepEqual(amounts(u('kaam kiya Verma ji 200 baaki')), ['work', 600, 400]);
});
test('unpaid: "200 baaki hai" while filling an entry is an answer, not a query', () => {
  const p = u('Verma ji ke yahan kaam kiya').entry;
  const r = u('200 baaki hai', { awaiting: 'amount_paid', pending: p });
  assert.equal(r.intent, 'CORRECTION');
  assert.deepEqual(amounts(r), ['work', 600, 400]);
});
test('unpaid: "dena tha" is still the amount due', () => {
  assert.deepEqual(amounts(u('Verma ji ke yahan kaam kiya, 600 dena tha, 400 diye')), ['work', 600, 400]);
});

// 2. Negation
for (const s of ['Verma ji ne 500 nahi diye', 'वर्मा जी ने 500 नहीं दिए', 'Verma ji nahi mila 500', 'Verma ji se 500 mila nahi']) {
  test(`negation: "${s}" never saves 500 as paid`, () => {
    const r = u(s);
    assert.ok(!r.entry || r.entry.amount_paid !== 500, JSON.stringify(amounts(r)));
    assert.equal(r.intent, 'QUERY_BALANCE');
  });
}
test('negation: "कुछ नहीं मिला" after the amount means paid 0', () => {
  assert.deepEqual(amounts(u('Verma ji 600 kaam kiya, कुछ नहीं मिला')), ['work', 600, 0]);
});
test('negation: "nahi mile" in a work sentence leaves that amount unpaid', () => {
  assert.deepEqual(amounts(u('Verma ji ke yahan kaam kiya 600 banta tha, 200 nahi mile')), ['work', 600, 400]);
});
test('negation: a leading "Nahi," correction still works', () => {
  const p = u('Aaj Verma ji ki site pe poora din kaam kiya, 600 banta tha, 400 mila').entry;
  assert.deepEqual(amounts(u('Nahi, 500 mila', { awaiting: 'confirm', pending: p })), ['work', 600, 500]);
});

// 3. English amount words
test('english: "due 600, got 400"', () => assert.deepEqual(amounts(u('worked at Verma ji, due 600, got 400')), ['work', 600, 400]));
test('english: "wage 600 received 500"', () => assert.deepEqual(amounts(u('Verma ji wage 600 received 500')), ['work', 600, 500]));
test('english: "rate 700 should get, paid 300"', () => assert.deepEqual(amounts(u('Verma ji rate 700 should get, paid 300')), ['work', 700, 300]));
test('english: "should get 700, given 300"', () => assert.deepEqual(amounts(u('Verma ji work, should get 700, given 300')), ['work', 700, 300]));

// 4. Work verbs without "kaam"
for (const s of ['safai ki', 'jhaadu pocha kiya', 'bartan dhoye', 'khana banaya', 'putai ki', 'painting ki', 'chinai ki', 'majdoori ki', 'dihadi lagayi', 'ghar ka kaam kiya']) {
  test(`work verb: "Verma ji ke yahan ${s}, 300 mile" is LOG_WORK`, () => {
    const r = u(`Verma ji ke yahan ${s}, 300 mile`);
    assert.equal(r.intent, 'LOG_WORK');
    assert.equal(r.entry.amount_paid, 300);
  });
}

// 5. Two bare numbers
test('two bare numbers: "Verma ji 600 400" -> due 600, paid 400, read back', () => {
  const r = u('Verma ji 600 400');
  assert.equal(r.intent, 'LOG_WORK');
  assert.deepEqual(amounts(r), ['work', 600, 400]);
  assert.match(readBack('hi', r.entry, TODAY), /600 mein se 400 mila/);
});

// 6. Paid in full
for (const s of ['Verma ji ke yahan kaam kiya, poore paise mil gaye', 'Verma ji kaam kiya pura mila', 'Verma ji kaam kiya sab mil gaya', 'Verma ji ke yahan kaam kiya, पूरे पैसे मिल गए']) {
  test(`paid in full: "${s}" -> paid = due`, () => assert.deepEqual(amounts(u(s)), ['work', 600, 600]));
}
test('paid in full: follows a stated due and a half day', () => {
  assert.deepEqual(amounts(u('Verma ji kaam kiya 700 banta tha, pura mila')), ['work', 700, 700]);
  const r = u('Sharma ji aadha din, poore paise mil gaye');
  assert.equal(r.entry.day_fraction, 0.5);
  assert.deepEqual(amounts(r), ['work', 250, 250]);
});
test('paid in full: as a correction at the read-back', () => {
  const p = u('Verma ji ke yahan kaam kiya 400 mila').entry;
  assert.deepEqual(amounts(u('nahi, poore paise mile', { awaiting: 'confirm', pending: p })), ['work', 600, 600]);
});
test('paid in full: "sab milake kitna" is still a total question', () => assert.equal(u('Sab milake kitna baaki hai?').intent, 'QUERY_TOTAL'));
