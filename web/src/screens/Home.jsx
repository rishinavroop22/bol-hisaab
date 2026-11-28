import { useEffect, useRef, useState } from 'react';
import { amt } from '@shared/speech/responses.js';
import { ui } from '../i18n.js';
import { hasVoice } from '../voice/speaker.js';
import { todayLocal } from '../api.js';
import VoiceOrb from '../visual/VoiceOrb.jsx';
import CountUp from '../components/CountUp.jsx';
import { voiceLevel } from '../voice/level.js';
import {
  MicIcon, StopIcon, RepeatIcon, HelpIcon, CheckIcon, CrossIcon, PersonIcon, CalendarIcon,
  RupeeIcon, SunIcon, WhatsAppIcon, BellIcon, UndoIcon, ListIcon, ShieldIcon,
} from '../components/Icons.jsx';

const LANG_LABEL = { hi: 'हिंदी', te: 'తెలుగు', kn: 'ಕನ್ನಡ' };
let COLORS = new Map(); // employer id -> colour, refreshed on every render

export default function Home({ dialog, state, recognizer, go }) {
  const T = ui(state.lang);
  COLORS = new Map(state.employers.map((e) => [e.id, e.color]));
  const supported = recognizer.supported;
  const nudge = state.nudges && state.nudges[0];
  const totalDue = state.employers.reduce((a, e) => a + Math.max(0, e.balance || 0), 0);
  const chipsRef = useRef(null);
  const [chipFade, setChipFade] = useState(false);
  useEffect(() => {
    const el = chipsRef.current;
    if (!el) return undefined;
    const check = () => setChipFade(el.scrollWidth - el.clientWidth - el.scrollLeft > 4);
    check();
    el.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    return () => {
      el.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
    };
  }, [state.employers]);
  const d0 = state.display;
  const flash = d0 && d0.kind === 'tick' ? 'success' : d0 && (d0.kind === 'cross' || d0.kind === 'mic') ? 'error' : null;
  const orbState =
    state.phase === 'LISTENING' ? 'listening' : state.phase === 'THINKING' ? 'thinking' : flash || (state.phase === 'SPEAKING' ? 'speaking' : 'idle');
  // a big read-back / answer card needs the room: the orb shrinks while it is shown
  const compact = !!d0 && state.phase !== 'LISTENING' && state.phase !== 'THINKING' && !['tick', 'cross', 'hint', 'mic'].includes(d0.kind);
  const confirming = !!state.awaiting && /^(confirm|check_|employer_confirm|employer_suggest|undo_confirm|nudge_remind)/.test(state.awaiting);
  const showYesNo = confirming && state.phase !== 'LISTENING';

  if (!supported) {
    return (
      <div className="screen notice">
        <div className="notice-card">
          <div className="notice-icon"><MicIcon size={64} /></div>
          <h1>{T.chrome}</h1>
          <p>{T.chromeSub}</p>
          <button className="btn" onClick={() => go('/helper')}>
            <ListIcon /> {T.helper}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`screen home phase-${state.phase.toLowerCase()}`}>
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">₹</span>
          <span className="brand-name">बोल हिसाब</span>
        </div>
        <div className="topbar-right">
          {state.offline || state.queued ? (
            <span className="pill warn" title={T.offline}>
              {state.queued ? `${state.queued} ${T.queued}` : '⚡'}
            </span>
          ) : null}
 <span className="pill glass">{LANG_LABEL[state.lang]}</span>
          <button className="icon-btn glass" onClick={() => go('/helper')} aria-label={T.helper}>
            <ListIcon />
          </button>
        </div>
      </header>

      {state.employers.length > 0 && (
        <div className="total-bar glass" aria-label={T.total}>
          <span className="total-label">{T.total}</span>
          <CountUp value={totalDue} className={`total-amt ${totalDue > 0 ? 'owed' : ''}`} />
        </div>
      )}

      {nudge && !state.display && state.phase === 'IDLE' && (
        <button className={`nudge glass ${nudge.level}`} onClick={() => dialog.playNudge(nudge)}>
          <BellIcon />
          <span className="nudge-name">{nudge.name}</span>
          <span className="nudge-amt">₹{amt(nudge.balance)}</span>
          <span className="nudge-age">{T.weeks(nudge.weeks)}</span>
        </button>
      )}

      <section className={`orb-stage ${compact ? 'compact' : ''} ${confirming ? 'tight' : ''}`}>
        <VoiceOrb state={orbState} level={voiceLevel.get} />
      </section>

      <main className="stage" aria-live="polite">
        <Stage state={state} T={T} dialog={dialog} />
      </main>

      {state.employers.length > 0 && !confirming && !(d0 && d0.kind === 'total') && (
        <div className={`chips-wrap ${chipFade ? 'fade' : ''}`}>
        <nav className="chips" aria-label="Employers" ref={chipsRef}>
          {state.employers.map((e) => (
            <button key={e.id} className="chip glass" style={{ '--c': e.color }} onClick={() => dialog.tapEmployer(e)}>
              <span className="chip-dot">{initial(e.name)}</span>
              <span className="chip-name">{e.name}</span>
              <span className={`chip-amt ${e.balance > 0 ? 'owed' : ''}`}>₹{amt(e.balance)}</span>
              {e.response && <span className={`chip-badge ${e.response.response}`}>{e.response.response === 'confirm' ? '✓' : '!'}</span>}
            </button>
          ))}
        </nav>
        </div>
      )}

      {showYesNo && (
        <div className="yesno">
          <button className="yn yes glass" onClick={dialog.tapYes} aria-label={T.yes}>
            <CheckIcon size={36} /> {T.yes}
          </button>
          <button className="yn no glass" onClick={dialog.tapNo} aria-label={T.no}>
            <CrossIcon size={36} /> {T.no}
          </button>
        </div>
      )}

      <footer className="controls">
        <button className="side-btn glass" onClick={dialog.repeat} disabled={!state.say} aria-label={T.repeat}>
          <RepeatIcon />
          <span>{T.repeat}</span>
        </button>
        <button
          className={`mic ${state.phase === 'LISTENING' ? 'on' : ''} ${state.phase === 'SPEAKING' ? 'talking' : ''}`}
          onClick={state.micBlocked ? dialog.retryMic : dialog.micTap}
          aria-label={state.phase === 'LISTENING' ? 'Stop' : 'Speak'}
        >
          {state.phase === 'LISTENING' ? <StopIcon /> : <MicIcon size={60} />}
          <span className="ring" aria-hidden="true" />
        </button>
        <button className="side-btn glass" onClick={() => dialog.handleText('madad')} aria-label={T.help}>
          <HelpIcon />
          <span>{T.help}</span>
        </button>
      </footer>
      <div className="status">{statusText(state, T)}</div>
    </div>
  );
}

const initial = (name) => (name || '?').trim().charAt(0).toUpperCase();

function statusText(s, T) {
  if (s.micBlocked) return T.mic;
  if (s.speechNetworkDown) return T.speechDown;
  if (s.phase === 'LISTENING') return T.listening;
  if (s.phase === 'THINKING') return T.thinking;
  if (s.phase === 'SPEAKING') return s.lang !== 'hi' && !hasVoice(s.lang) ? T.noVoice : T.speaking;
  return T.tap;
}

function Stage({ state, T, dialog }) {
  const d = state.display;
  if (state.phase === 'LISTENING') {
    return (
      <div className="card listening">
        <p className="heard big">{state.interim || '…'}</p>
      </div>
    );
  }
  if (state.phase === 'THINKING') {
    return (
      <div className="card">
        <p className="heard big">“{state.heard}”</p>
        <div className="dots" aria-hidden="true"><i /><i /><i /></div>
      </div>
    );
  }
  const said = state.phase === 'SPEAKING' || d ? <p className="say">{state.say}</p> : null;
  const heard = state.heard ? <p className="heard small">“{state.heard}”</p> : null;
  if (!d) {
    return (
      <div className="card intro">
        <p className="intro-label">{T.trySaying}</p>
        <p className="intro-example">{T.example}</p>
      </div>
    );
  }
  switch (d.kind) {
    case 'entry':
      return (
        <div className={`card entry ${d.warn ? 'warn' : ''}`}>
          {heard}
          <EntryCard e={d.entry} T={T} />
          {said}
        </div>
      );
    case 'question':
      return (
        <div className="card question">
          {heard}
          <div className="q-icon">
            {d.slot === 'employer' || d.slot === 'employer_confirm' ? <PersonIcon /> : d.slot === 'date' ? <CalendarIcon /> : d.slot === 'which' ? <HelpIcon size={56} /> : <RupeeIcon />}
          </div>
          {d.entry && d.entry.employer && d.slot !== 'employer' && <EmployerTag emp={d.entry.employer} T={T} />}
          {said}
        </div>
      );
    case 'tick':
      return (
        <div className="card result ok">
          <div className="badge ok"><CheckIcon /></div>
          {d.employer && (
            <div className="big-amount">
              <EmployerTag emp={d.employer} T={T} />
              <CountUp value={Math.max(0, d.amount)} className="amount" />
              <span className="amount-label">{T.balance}</span>
            </div>
          )}
          {said}
        </div>
      );
    case 'cross':
    case 'hint':
      return (
        <div className={`card result ${d.kind === 'cross' ? 'bad' : ''}`}>
          <div className={`badge ${d.kind === 'cross' ? 'bad' : 'muted'}`}>{d.kind === 'cross' ? <CrossIcon /> : <HelpIcon size={56} />}</div>
          {said}
        </div>
      );
    case 'mic':
      return (
        <div className="card result bad">
          <div className="badge bad"><CrossIcon /></div>
          <p className="say">{T.mic}</p>
          <button className="btn" onClick={dialog.retryMic}>{T.retry}</button>
        </div>
      );
    case 'amount':
      return (
        <div className="card">
          <div className="big-amount">
            <EmployerTag emp={d.employer} T={T} />
            <CountUp value={Math.abs(d.amount)} className={`amount ${d.amount < 0 ? 'neg' : ''}`} />
            <span className="amount-label">
              {d.amount < 0 ? `${T.advance} · ${T.owes}` : T.balance}
              {d.days > 0 ? ` · ${d.days} ${T.days}` : ''}
            </span>
            {d.response && (
              <span className={`resp-pill ${d.response.response}`}>
                <ShieldIcon /> {d.response.response === 'confirm' ? T.confirmed : T.disputed}
              </span>
            )}
          </div>
          {said}
        </div>
      );
    case 'total':
      return (
        <div className="card">
          <div className="big-amount">
            <CountUp value={d.amount} className="amount" />
            <span className="amount-label">{T.total}</span>
          </div>
          <ul className="mini-list">
            {d.items.map((e) => (
              <li key={e.id} style={{ '--c': e.color }}>
                <span className="chip-dot">{initial(e.name)}</span>
                <span>{e.name}</span>
                <b>₹{amt(e.balance)}</b>
              </li>
            ))}
          </ul>
          {said}
        </div>
      );
    case 'week':
      return (
        <div className="card">
          <p className="week-title">{T.week}</p>
          <div className="trio">
            <div><span>{T.days}</span><b>{d.week.days}</b></div>
            <div><span>{T.earned}</span><b>₹{amt(d.week.earned)}</b></div>
            <div><span>{T.received}</span><b>₹{amt(d.week.received)}</b></div>
          </div>
          {said}
        </div>
      );
    case 'share':
      return (
        <div className="card share">
          <EmployerTag emp={d.employer} T={T} />
          <span className="amount">₹{amt(d.amount)}</span>
          <a className="wa-btn" href={d.whatsapp} target="_blank" rel="noopener noreferrer">
            <WhatsAppIcon /> {T.whatsapp}
          </a>
          <a className="link" href={d.url} target="_blank" rel="noopener noreferrer">{T.viewStatement} ↗</a>
          {said}
        </div>
      );
    case 'undo':
    case 'undone':
      return (
        <div className={`card result ${d.kind === 'undone' ? 'bad' : ''}`}>
          <div className="badge muted"><UndoIcon /></div>
          <p className="undo-line">
            <b>{d.entry.employer_name}</b> · {d.entry.work_date === todayLocal() ? T.today : d.entry.work_date.slice(8, 10) + '/' + d.entry.work_date.slice(5, 7)} · ₹
            {amt(d.entry.type === 'work' ? d.entry.amount_due : d.entry.type === 'payment' ? d.entry.amount_paid : d.entry.amount_advance)}
          </p>
          {said}
        </div>
      );
    case 'nudge':
      return (
        <div className="card result">
          <div className="badge warn"><BellIcon size={56} /></div>
          <div className="big-amount">
            <span className="amount">₹{amt(d.nudge.balance)}</span>
            <span className="amount-label">{d.nudge.name} · {T.weeks(d.nudge.weeks)}</span>
          </div>
          {d.helpline && (
            <a className="btn ghost" href={`tel:${d.helpline.number}`}>📞 {T.helpline} {d.helpline.number}</a>
          )}
          {said}
        </div>
      );
    case 'help':
    default:
      return (
        <div className="card intro">
          <div className="intro-mic"><HelpIcon size={44} /></div>
          {said}
        </div>
      );
  }
}

function EmployerTag({ emp, T }) {
  if (!emp) return null;
  const name = emp.name || emp.spoken;
  return (
    <span className="emp-tag" style={{ '--c': emp.color || COLORS.get(emp.id) || '#6b6358' }}>
      <span className="chip-dot">{initial(name)}</span>
      {name}
      {emp.match === 'new' && <em>{T.newName}</em>}
    </span>
  );
}

function EntryCard({ e, T }) {
  const date = e.date === todayLocal() ? T.today : `${e.date.slice(8, 10)}/${e.date.slice(5, 7)}`;
  if (e.type === 'work') {
    const bal = (e.amount_due || 0) - (e.amount_paid || 0);
    return (
      <div className="entry-card">
        <div className="entry-head">
          <EmployerTag emp={e.employer} T={T} />
          <span className="pill"><CalendarIcon size={18} /> {date}</span>
          <span className="pill"><SunIcon half={e.day_fraction === 0.5} size={18} /> {e.day_fraction === 0.5 ? T.half : e.day_fraction === 1 ? T.full : `${e.day_fraction} ${T.days}`}</span>
        </div>
        <div className="trio">
          <div><span>{T.due}</span><b>₹{amt(e.amount_due)}</b></div>
          <div><span>{T.paid}</span><b>₹{amt(e.amount_paid)}</b></div>
          <div className={bal > 0 ? 'owed' : ''}><span>{T.balance}</span><b>₹{amt(bal)}</b></div>
        </div>
      </div>
    );
  }
  const value = e.type === 'payment' ? e.amount_paid : e.amount_advance;
  return (
    <div className="entry-card">
      <div className="entry-head">
        <EmployerTag emp={e.employer} T={T} />
        <span className="pill"><CalendarIcon size={18} /> {date}</span>
      </div>
      <div className="big-amount">
        <span className="amount">₹{amt(value)}</span>
        <span className="amount-label">{e.type === 'payment' ? T.paid : T.advance}</span>
      </div>
    </div>
  );
}
