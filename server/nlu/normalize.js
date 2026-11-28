// Text normalisation shared by server and browser.
//
// Chrome's hi-IN / te-IN / kn-IN recognisers return native script (Devanagari,
// Telugu, Kannada) mixed with Latin and digits. We transliterate every token to
// a rough Latin form, then reduce it to a "phonetic key" so that spelling
// variants meet: "baaki" / "baki" / "बाकी" -> "baki", "milaa" / "मिला" -> "mila".

// Devanagari, Telugu and Kannada share the same ISCII-derived layout inside
// their Unicode blocks, so one offset table covers all three scripts.
const BLOCKS = [
  { base: 0x0900, script: 'deva' },
  { base: 0x0c00, script: 'telu' },
  { base: 0x0c80, script: 'knda' },
];

const CONS = {
  0x15: 'k', 0x16: 'kh', 0x17: 'g', 0x18: 'gh', 0x19: 'n',
  0x1a: 'ch', 0x1b: 'chh', 0x1c: 'j', 0x1d: 'jh', 0x1e: 'n',
  0x1f: 't', 0x20: 'th', 0x21: 'd', 0x22: 'dh', 0x23: 'n',
  0x24: 't', 0x25: 'th', 0x26: 'd', 0x27: 'dh', 0x28: 'n', 0x29: 'n',
  0x2a: 'p', 0x2b: 'ph', 0x2c: 'b', 0x2d: 'bh', 0x2e: 'm',
  0x2f: 'y', 0x30: 'r', 0x31: 'r', 0x32: 'l', 0x33: 'l', 0x34: 'l', 0x35: 'v',
  0x36: 'sh', 0x37: 'sh', 0x38: 's', 0x39: 'h',
};
// Devanagari precomposed nukta letters (क़ ख़ ग़ ज़ ड़ ढ़ फ़ य़)
const DEVA_NUKTA_CONS = { 0x58: 'k', 0x59: 'kh', 0x5a: 'g', 0x5b: 'z', 0x5c: 'r', 0x5d: 'rh', 0x5e: 'f', 0x5f: 'y' };
const NUKTA_SHIFT = { j: 'z', ph: 'f', d: 'r', dh: 'rh' };

const VOWELS = {
  0x05: 'a', 0x06: 'aa', 0x07: 'i', 0x08: 'ee', 0x09: 'u', 0x0a: 'oo', 0x0b: 'ri', 0x0c: 'li',
  0x0d: 'e', 0x0e: 'e', 0x0f: 'e', 0x10: 'ai', 0x11: 'o', 0x12: 'o', 0x13: 'o', 0x14: 'au',
};
const MATRAS = {
  0x3e: 'aa', 0x3f: 'i', 0x40: 'ee', 0x41: 'u', 0x42: 'oo', 0x43: 'ri', 0x44: 'ri',
  0x45: 'e', 0x46: 'e', 0x47: 'e', 0x48: 'ai', 0x49: 'o', 0x4a: 'o', 0x4b: 'o', 0x4c: 'au',
};
const VIRAMA = 0x4d;
const NUKTA = 0x3c;

function blockOf(cp) {
  for (const b of BLOCKS) if (cp >= b.base && cp < b.base + 0x80) return b;
  return null;
}

/** Transliterate one word (Indic script) to rough Latin. Non-Indic characters pass through. */
export function transliterateWord(word) {
  const units = []; // {syl:true, c, v, inh, coda} | {raw}
  let script = null;
  const lastSyl = () => {
    const u = units[units.length - 1];
    return u && u.syl ? u : null;
  };
  for (const ch of word) {
    const cp = ch.codePointAt(0);
    const b = blockOf(cp);
    if (!b) {
      units.push({ raw: ch });
      continue;
    }
    script = script || b.script;
    const off = cp - b.base;
    if (off >= 0x66 && off <= 0x6f) {
      units.push({ raw: String(off - 0x66) });
    } else if (CONS[off] !== undefined || (b.script === 'deva' && DEVA_NUKTA_CONS[off])) {
      const c = CONS[off] !== undefined ? CONS[off] : DEVA_NUKTA_CONS[off];
      units.push({ syl: true, c, v: 'a', inh: true, coda: '' });
    } else if (off === NUKTA) {
      const s = lastSyl();
      if (s && NUKTA_SHIFT[s.c]) s.c = NUKTA_SHIFT[s.c];
    } else if (MATRAS[off] !== undefined) {
      const s = lastSyl();
      if (s && s.inh) {
        s.v = MATRAS[off];
        s.inh = false;
      } else units.push({ syl: true, c: '', v: MATRAS[off], inh: false, coda: '' });
    } else if (off === VIRAMA) {
      const s = lastSyl();
      if (s) {
        s.v = '';
        s.inh = false;
      }
    } else if (VOWELS[off] !== undefined) {
      units.push({ syl: true, c: '', v: VOWELS[off], inh: false, coda: '' });
    } else if (off === 0x01 || off === 0x02) {
      const s = lastSyl();
      if (s) s.coda += 'n';
      else units.push({ raw: 'n' });
    } else if (off === 0x03) {
      const s = lastSyl();
      if (s) s.coda += 'h';
    } else if (off === 0x64 || off === 0x65) {
      units.push({ raw: ' ' });
    }
    // other marks (length marks, avagraha, ...) are ignored
  }

  // Hindi schwa deletion: drop the final inherent "a", then medial ones in V C(a) C V.
  if (script === 'deva') {
    const syls = units.filter((u) => u.syl);
    if (syls.length > 1) {
      const last = syls[syls.length - 1];
      if (last.inh && last.c && !last.coda) last.v = '';
      for (let i = syls.length - 2; i >= 1; i--) {
        const u = syls[i];
        if (u.inh && u.c && !u.coda && syls[i - 1].v && syls[i + 1].c && syls[i + 1].v) u.v = '';
      }
    }
  }
  return units.map((u) => (u.syl ? u.c + u.v + u.coda : u.raw)).join('');
}

const INDIC_RE = /[ऀ-ॿఀ-೿]/;

export function transliterate(text) {
  if (!INDIC_RE.test(text)) return text;
  return text.replace(/[ऀ-ॿఀ-೿]+/g, (w) => transliterateWord(w));
}

/**
 * Phonetic key: lowercase, merge long vowels, w->v, z->j, ph->f, collapse doubled letters.
 * Aspiration (th, dh, ...) is kept so that "saat" (7) and "saath" (60) stay apart.
 */
export function phoneticKey(s) {
  return String(s)
    .toLowerCase()
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/ph/g, 'f')
    .replace(/q/g, 'k')
    .replace(/c+h+c+h+/g, 'ch')
    .replace(/([a-z])\1+/g, '$1');
}

/**
 * Split text into tokens. Each token: { orig, latin, key } or a separator { sep: true }.
 * Commas / full stops / question marks become separators so slot windows stop at them.
 */
export function tokenize(text) {
  let t = String(text || '').normalize('NFC');
  t = t.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966));
  t = t.replace(/[౦-౯]/g, (d) => String(d.charCodeAt(0) - 0x0c66));
  t = t.replace(/[೦-೯]/g, (d) => String(d.charCodeAt(0) - 0x0ce6));
  t = t.replace(/₹/g, ' ');
  t = t.replace(/(\d)[,](?=\d{2,3}(\D|$))/g, '$1'); // 1,200 -> 1200 ; 1,00,000 -> 100000
  t = t.replace(/(\d)[,](?=\d{2,3}(\D|$))/g, '$1');
  t = t.replace(/(\d)(?=[^\d\s.,!?])/g, '$1 ').replace(/([^\d\s.,!?/-])(?=\d)/g, '$1 ');
  t = t.replace(/[।॥]/g, ' . ');

  const tokens = [];
  const re = /(\d+(?:\.\d+)?)|([.,!?;:]+)|([^\s.,!?;:"'“”‘’()\[\]{}<>*#@&=+\\|/_-]+)/g;
  let m;
  while ((m = re.exec(t))) {
    if (m[1]) tokens.push({ orig: m[1], latin: m[1], key: m[1] });
    else if (m[2]) {
      if (tokens.length && !tokens[tokens.length - 1].sep) tokens.push({ sep: true, orig: m[2] });
    } else if (m[3]) {
      const latin = transliterate(m[3]).toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!latin) continue;
      tokens.push({ orig: m[3], latin, key: phoneticKey(latin) });
    }
  }
  return tokens;
}

/** Space-joined keys of non-separator tokens (used for phrase regexes). */
export function keyText(tokens) {
  return tokens
    .filter((t) => !t.sep)
    .map((t) => t.key)
    .join(' ');
}

/** Build a word-boundary regex over the key text from an alternation body. */
export function rx(body) {
  return new RegExp('(?:^| )(?:' + body + ')(?= |$)');
}
