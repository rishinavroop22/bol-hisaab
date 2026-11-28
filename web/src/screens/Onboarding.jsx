import { useRef, useState } from 'react';
import { t as speech, LANGS } from '@shared/speech/responses.js';
import { tokenize, keyText } from '@shared/nlu/normalize.js';
import { RX } from '@shared/nlu/intents.js';
import { api } from '../api.js';
import { ui } from '../i18n.js';
import { chime } from '../voice/chime.js';
import { MicIcon, StopIcon, CheckIcon, CrossIcon, ListIcon } from '../components/Icons.jsx';

// Words around a spoken name ("mera naam Raju hai", "naa peru Raju", "nanna hesaru Raju")
const NAME_FILLER = /^(mera|meri|mere|nam|naam|name|hai|hu|hun|hoon|hum|main|mai|me|my|is|i|am|its|naa|na|peru|nanu|nanna|hesaru|hesru|nenu|ji|myself|bolte|kehte|ni|da|ra|andi|alli|ide|du)$/;

const STATE_WORDS = [
  ['karnataka', /^(karnatak|karnatakam|kanatak|bangalor|bengaluru|bangaluru)/],
  ['telangana', /^(telangan|tilangan|haidrabad|hyderabad)/],
  ['andhra', /^(andhr|andr|ap$)/],
  ['delhi', /^(dili|delhi|dehli|dilli)/],
  ['maharashtra', /^(maharashtr|maharastr|mumbai|pune)/],
  ['uttarpradesh', /^(utar|uttar|up$|lucknow|lakhnau)/],
  ['bihar', /^(bihar|patna)/],
  ['tamilnadu', /^(tamil|chennai|chenai)/],
  ['rajasthan', /^(rajasthan|jaipur)/],
];

function extractName(text) {
  const toks = tokenize(text).filter((t) => !t.sep && !NAME_FILLER.test(t.key));
  return toks
    .slice(0, 3)
    .map((t) => (/^[a-z]/.test(t.orig) ? t.orig.charAt(0).toUpperCase() + t.orig.slice(1) : t.orig))
    .join(' ');
}

function matchState(text) {
  for (const t of tokenize(text)) {
    if (t.sep) continue;
    for (const [id, re] of STATE_WORDS) if (re.test(t.key)) return id;
  }
  return null;
}

export default function Onboarding({ recognizer, speaker, states, onDone, go }) {
  const [lang, setLang] = useState(null);
  const [step, setStep] = useState('lang');
  const [name, setName] = useState('');
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState('');
  const [say, setSay] = useState('');
  const stepRef = useRef('lang');
  const nameRef = useRef('');
  const langRef = useRef(null);
  const T = ui(lang || 'hi');
  const S = speech(lang || 'hi');

  const goto = (st) => {
    stepRef.current = st;
    setStep(st);
  };

  async function talk(text, l, thenListen) {
    setSay(text);
    await speaker.speak(text, l);
    if (thenListen) listen(l);
  }

  function listen(l = langRef.current) {
    if (!recognizer.supported) return;
    speaker.cancel();
    chime.listen();
    setListening(true);
    setHeard('');
    recognizer.start({
      lang: LANGS[l].code,
      onInterim: (x) => setHeard(x),
      onResult: (alts) => {
        setListening(false);
        onHeard(alts[0].text, l);
      },
      onError: () => setListening(false),
      onNoResult: () => setListening(false),
    });
  }

  function onHeard(text, l) {
    setHeard(text);
    const kt = keyText(tokenize(text));
    const L = speech(l);
    if (stepRef.current === 'name') {
      const n = extractName(text);
      if (!n) return talk(L.askName, l, true);
      setName(n);
      nameRef.current = n;
      goto('nameConfirm');
      return talk(L.nameConfirm(n), l, true);
    }
    if (stepRef.current === 'nameConfirm') {
      if (RX.no.test(kt)) {
        goto('name');
        return talk(L.askName, l, true);
      }
      if (RX.yes.test(kt)) return askState(l);
      return talk(L.nameConfirm(nameRef.current), l, true);
    }
    if (stepRef.current === 'state') {
      if (RX.skip.test(kt) || RX.no.test(kt)) return finish(null);
      const st = matchState(text);
      if (st) return finish(st);
      return talk(L.askState, l, true);
    }
  }

  function pickLang(l) {
    chime.unlock();
    setLang(l);
    langRef.current = l;
    goto('name');
    talk(speech(l).askName, l, true);
  }

  function askState(l = langRef.current) {
    goto('state');
    talk(speech(l).askState, l, true);
  }

  async function finish(state) {
    recognizer.abort();
    goto('saving');
    const n = nameRef.current;
    const l = langRef.current || 'hi';
    await api.saveProfile({ name: n, lang: l, state });
    chime.success();
    await speaker.speak(speech(l).ready(n), l);
    onDone();
  }

  return (
    <div className="screen onboarding">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">₹</span>
          <span className="brand-name">बोल हिसाब</span>
        </div>
        <button className="icon-btn glass" onClick={() => go("/helper")} aria-label="Helper">
          <ListIcon />
        </button>
      </header>

      {step === 'lang' && (
        <main className="ob-body">
          <h1 className="ob-title">
            नमस्ते · నమస్తే · ನಮಸ್ಕಾರ
          </h1>
          <p className="ob-sub">Choose your language · भाषा चुनिए</p>
          <div className="lang-grid">
            {Object.entries(LANGS).map(([id, l]) => (
              <button key={id} className="lang-btn" onClick={() => pickLang(id)}>
                <span className="lang-native">{l.name}</span>
                <span className="lang-en">{l.english}</span>
              </button>
            ))}
          </div>
          {!recognizer.supported && <p className="warn-text">{T.chrome}. {T.chromeSub}</p>}
        </main>
      )}

      {step !== 'lang' && (
        <main className="ob-body">
          <p className="say">{say}</p>
          {(step === 'name' || step === 'nameConfirm') && (
            <div className="ob-name">
              <span className="ob-name-value">{name || heard || '…'}</span>
              {step === 'nameConfirm' && (
                <div className="yesno inline">
                  <button className="yn yes" onClick={() => askState()}>
                    <CheckIcon size={32} /> {T.yes}
                  </button>
                  <button
                    className="yn no"
                    onClick={() => {
                      setName('');
                      nameRef.current = '';
                      goto('name');
                      talk(S.askName, lang, true);
                    }}
                  >
                    <CrossIcon size={32} /> {T.no}
                  </button>
                </div>
              )}
            </div>
          )}
          {step === 'state' && (
            <div className="state-grid">
              {states.filter((s) => s.id !== 'central').map((s) => (
                <button key={s.id} className="state-btn" onClick={() => finish(s.id)}>
                  {s.label}
                </button>
              ))}
              <button className="state-btn skip" onClick={() => finish(null)}>
                Skip · छोड़ें
              </button>
            </div>
          )}
          {step !== 'saving' && (
            <div className="controls single">
              <button className={`mic ${listening ? 'on' : ''}`} onClick={() => (listening ? recognizer.stop() : listen())} aria-label="Speak">
                {listening ? <StopIcon /> : <MicIcon size={60} />}
                <span className="ring" aria-hidden="true" />
              </button>
            </div>
          )}
          {listening && <p className="heard">{heard}</p>}
        </main>
      )}
    </div>
  );
}
