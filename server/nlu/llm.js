// Optional LLM fallback. Used ONLY when LLM_API_KEY is set AND the rule parser is unsure.
// The LLM output is validated and turned back into a plain Hinglish sentence that the rule
// parser re-reads, so there is exactly one code path for slots, checks and read-backs.
import { llmStatus } from '../config/index.js';

const PROMPT = `You extract structured data from what a daily-wage worker in India said (Hindi, Hinglish, Telugu or Kannada, possibly mis-transcribed).
Return ONLY a JSON object with these keys:
{"intent": one of "LOG_WORK","LOG_PAYMENT","LOG_ADVANCE","QUERY_BALANCE","QUERY_TOTAL","WEEKLY_SUMMARY","SHARE_STATEMENT","REMIND","UNDO_LAST","CONFIRM_YES","CONFIRM_NO","HELP","UNKNOWN",
 "employer": employer surname in Latin letters or null,
 "date": "today" | "yesterday" | "day_before" | day-of-month number | null,
 "day_fraction": 1 | 0.5 | number of days | null,
 "amount_due": integer rupees the work was worth or null,
 "amount_paid": integer rupees received or null,
 "amount_advance": integer rupees taken as advance or null}
Never invent amounts that were not said.`;

const INTENTS = new Set(['LOG_WORK', 'LOG_PAYMENT', 'LOG_ADVANCE', 'QUERY_BALANCE', 'QUERY_TOTAL', 'WEEKLY_SUMMARY', 'SHARE_STATEMENT', 'REMIND', 'UNDO_LAST', 'CONFIRM_YES', 'CONFIRM_NO', 'HELP', 'UNKNOWN']);

export const llmEnabled = () => llmStatus() === 'enabled';

export async function llmExtract(text, lang) {
  if (!llmEnabled()) return null;
  const base = (process.env.LLM_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const model = process.env.LLM_MODEL || 'gpt-4o-mini';
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6000);
  try {
    const r = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.LLM_API_KEY}` },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: PROMPT },
          { role: 'user', content: `Language: ${lang}\nWorker said: ${text}` },
        ],
      }),
    });
    if (!r.ok) return null;
    const j = await r.json();
    return validate(JSON.parse(j.choices?.[0]?.message?.content || 'null'));
  } catch {
    return null; // network down, timeout, bad JSON -> keep the rule result
  } finally {
    clearTimeout(timer);
  }
}

function int(v) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n < 10000000 ? Math.round(n) : null;
}

export function validate(o) {
  if (!o || typeof o !== 'object' || !INTENTS.has(o.intent)) return null;
  const emp = typeof o.employer === 'string' && /^[A-Za-z][A-Za-z .'-]{1,30}$/.test(o.employer.trim()) ? o.employer.trim() : null;
  const df = Number(o.day_fraction);
  return {
    intent: o.intent,
    employer: emp,
    date: ['today', 'yesterday', 'day_before'].includes(o.date) ? o.date : int(o.date) && int(o.date) <= 31 ? int(o.date) : null,
    day_fraction: df > 0 && df <= 31 ? df : null,
    amount_due: int(o.amount_due),
    amount_paid: int(o.amount_paid),
    amount_advance: int(o.amount_advance),
  };
}

/** Turn validated LLM output into a canonical Hinglish sentence for the rule parser. */
export function toCanonicalSentence(x) {
  if (!x) return null;
  const parts = [];
  const date = x.date === 'today' ? 'aaj' : x.date === 'yesterday' ? 'kal' : x.date === 'day_before' ? 'parson' : x.date ? `${x.date} tarikh` : '';
  const emp = x.employer ? `${x.employer.split(/\s+/)[0]} ji` : '';
  switch (x.intent) {
    case 'LOG_WORK':
      parts.push(date, emp && `${emp} ke yahan`, x.day_fraction === 0.5 ? 'aadha din' : x.day_fraction && x.day_fraction !== 1 ? `${x.day_fraction} din` : 'poora din', 'kaam kiya');
      if (x.amount_due != null) parts.push(`${x.amount_due} banta tha`);
      if (x.amount_paid != null) parts.push(x.amount_paid === 0 ? 'kuch nahi mila' : `${x.amount_paid} mila`);
      break;
    case 'LOG_PAYMENT':
      parts.push(emp && `${emp} ne`, date, x.amount_paid != null ? `${x.amount_paid} diye` : 'paise diye');
      break;
    case 'LOG_ADVANCE':
      parts.push(emp && `${emp} se`, date, x.amount_advance != null ? `${x.amount_advance} advance liya` : 'advance liya');
      break;
    case 'QUERY_BALANCE':
      parts.push(emp && `${emp} se`, 'kitna lena hai');
      break;
    case 'QUERY_TOTAL':
      return 'sab milake kitna baaki hai';
    case 'WEEKLY_SUMMARY':
      return 'is hafte kitna kamaya';
    case 'SHARE_STATEMENT':
      return `${emp} ko hisaab bhejo`;
    case 'REMIND':
      return `${emp} ko yaad dilao`;
    case 'UNDO_LAST':
      return 'pichla hatao';
    case 'CONFIRM_YES':
      return 'haan';
    case 'CONFIRM_NO':
      return 'nahi';
    case 'HELP':
      return 'madad';
    default:
      return null;
  }
  return parts.filter(Boolean).join(' ');
}
