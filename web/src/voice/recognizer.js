// Wraps the browser Web Speech API (Chrome / Edge). No key needed.
import { voiceLevel } from './level.js';

const Impl = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

export function createRecognizer() {
  let rec = null;
  let gotFinal = false;

  function stop() {
    if (rec) {
      try {
        rec.stop();
      } catch {
        /* already stopped */
      }
    }
  }
  function abort() {
    if (rec) {
      const r = rec;
      rec = null;
      r.onresult = r.onerror = r.onend = null;
      voiceLevel.stop();
      try {
        r.abort();
      } catch {
        /* ignore */
      }
    }
  }

  /**
   * start({ lang, onInterim(text), onResult([{text, confidence}]), onError(code), onNoResult() })
   * Error codes: 'not-allowed' | 'no-speech' | 'network' | 'audio-capture' | 'language-not-supported' | ...
   */
  function start({ lang, onInterim, onResult, onError, onNoResult }) {
    if (!Impl) return onError && onError('unsupported');
    abort();
    gotFinal = false;
    const r = new Impl();
    rec = r;
    r.lang = lang || 'hi-IN';
    r.interimResults = true;
    r.continuous = false;
    r.maxAlternatives = 3;
    // visual only: drives the orb (no second mic stream)
    voiceLevel.start();
    r.onsoundstart = () => voiceLevel.sound();
    r.onspeechstart = () => voiceLevel.speech();
    r.onspeechend = () => voiceLevel.quiet();
    r.onsoundend = () => voiceLevel.quiet();
    r.onaudioend = () => voiceLevel.stop();
    r.onresult = (ev) => {
      let interim = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        if (res.isFinal) {
          gotFinal = true;
          const alts = Array.from(res, (a) => ({ text: a.transcript.trim(), confidence: a.confidence || 0 })).filter((a) => a.text);
          if (alts.length) {
            rec = null;
            r.onend = null;
            onResult && onResult(alts);
            try {
              r.stop();
            } catch {
              /* ignore */
            }
          }
        } else interim += res[0].transcript;
      }
      if (interim) voiceLevel.interim(interim);
      if (interim && onInterim) onInterim(interim);
    };
    r.onerror = (ev) => {
      if (ev.error === 'aborted') return;
      gotFinal = true; // suppress onNoResult
      rec = null;
      onError && onError(ev.error);
    };
    r.onend = () => {
      voiceLevel.stop();
      if (rec === r) rec = null;
      if (!gotFinal) onNoResult && onNoResult();
    };
    try {
      r.start();
    } catch (e) {
      onError && onError('start-failed');
    }
  }

  return { supported: !!Impl, start, stop, abort, isActive: () => !!rec };
}
