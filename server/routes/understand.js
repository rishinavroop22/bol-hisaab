import { Router } from 'express';
import { understandBest, understand } from '../nlu/index.js';
import { llmEnabled, llmExtract, toCanonicalSentence } from '../nlu/llm.js';
import { getProfile } from '../db.js';
import { minWageFor } from '../config/index.js';

const LLM_THRESHOLD = 0.6;

export default function understandRoutes(db) {
  const r = Router();

  // POST /api/understand { text, lang, context, alternatives: [{text, confidence}] }
  r.post('/understand', async (req, res) => {
    const { text = '', lang = 'hi', context = {}, alternatives = [] } = req.body || {};
    const employers = db.prepare('SELECT id, name, name_key, daily_wage FROM employers').all();
    const profile = getProfile(db);
    const opts = { minWage: minWageFor(profile && profile.state) };
    const candidates = [{ text: String(text).slice(0, 500), confidence: context.asrConfidence }];
    for (const a of Array.isArray(alternatives) ? alternatives.slice(0, 4) : []) {
      if (a && typeof a.text === 'string' && a.text !== text) candidates.push({ text: a.text.slice(0, 500), confidence: a.confidence });
    }
    let result = understandBest(candidates, lang, context, employers, opts);

    if (result.confidence < LLM_THRESHOLD && llmEnabled() && result.text) {
      const extracted = await llmExtract(result.text, lang);
      const sentence = toCanonicalSentence(extracted);
      if (sentence) {
        const viaLlm = understand(sentence, lang, { ...context, asrConfidence: undefined }, employers, opts);
        if (viaLlm.intent !== 'UNKNOWN' && viaLlm.confidence > result.confidence) {
          const heard = result.text;
          result = { ...viaLlm, text: heard, source: 'llm', llmSentence: sentence };
          if (result.entry) result.entry.transcripts = [...(context.pending?.transcripts || []), heard].slice(-6);
        }
      }
    }
    res.json(result);
  });

  return r;
}
