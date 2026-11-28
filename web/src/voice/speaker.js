// Wraps speechSynthesis. Picks a hi-IN / te-IN / kn-IN voice when available, rate 0.9.
const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
const CODES = { hi: 'hi-IN', te: 'te-IN', kn: 'kn-IN' };
let voices = [];
let current = null; // keep a reference so Chrome does not garbage-collect the utterance (onend bug)

function loadVoices() {
  if (synth) voices = synth.getVoices();
}
// getVoices() can start the OS speech engine synchronously (slow on a cold start), so it is not
// called while the page loads: first use, or idle time after load, whichever comes first.
if (synth) {
  synth.addEventListener?.('voiceschanged', loadVoices);
  const warm = () => setTimeout(() => (window.requestIdleCallback ? window.requestIdleCallback(loadVoices, { timeout: 4000 }) : loadVoices()), 2500);
  if (document.readyState === 'complete') warm();
  else window.addEventListener('load', warm, { once: true });
}

export function pickVoice(lang) {
  if (!voices.length) loadVoices();
  const code = CODES[lang] || 'hi-IN';
  const prefix = code.slice(0, 2);
  const norm = (v) => v.lang.replace('_', '-').toLowerCase();
  const exact = voices.filter((v) => norm(v) === code.toLowerCase());
  const loose = voices.filter((v) => norm(v).startsWith(prefix));
  const pool = exact.length ? exact : loose;
  return pool.find((v) => /google/i.test(v.name)) || pool.find((v) => !v.localService) || pool[0] || null;
}

export function hasVoice(lang) {
  loadVoices();
  return !!pickVoice(lang);
}

export function createSpeaker() {
  let cancelToken = 0;

  function cancel() {
    cancelToken++;
    if (synth) synth.cancel();
    current = null;
  }

  /** Speak and resolve when finished (or cancelled). Never rejects. */
  function speak(text, lang) {
    return new Promise((resolve) => {
      const token = ++cancelToken;
      if (!synth || !text) return resolve();
      synth.cancel();
      const voice = pickVoice(lang);
      // Telugu/Kannada text with no matching voice would be read out as garbage by an English
      // voice, so we stay silent (the text is shown on screen) and wait a moment instead.
      if (!voice && lang !== 'hi') {
        setTimeout(resolve, Math.min(6000, 1200 + text.length * 40));
        return;
      }
      const u = new SpeechSynthesisUtterance(text);
      u.lang = CODES[lang] || 'hi-IN';
      if (voice) u.voice = voice;
      u.rate = 0.9;
      current = u;
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(guard);
        current = null;
        resolve();
      };
      u.onend = finish;
      u.onerror = finish;
      // Safety net: Chrome sometimes never fires onend.
      const guard = setTimeout(finish, 2500 + text.length * 110);
      setTimeout(() => {
        if (token === cancelToken) synth.speak(u);
        else finish();
      }, 30);
    });
  }

  return { speak, cancel, supported: !!synth };
}
