import { useEffect, useState } from 'react';
import { amt } from '@shared/speech/responses.js';
import { api } from '../api.js';
import { ShieldIcon, MicIcon } from '../components/Icons.jsx';

// Helper / NGO screen: for a family member, union volunteer or judge.
// Readable tables, edits with an audit trail, demo data, and a typed backup for testing.
export default function Helper({ dialog, state, profileInfo, onProfile, go }) {
  const [entries, setEntries] = useState([]);
  const [filter, setFilter] = useState('');
  const [chain, setChain] = useState(null);
  const [health, setHealth] = useState(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(null);
  const [profile, setProfile] = useState(profileInfo.profile || { name: '', lang: 'hi', state: '' });
  const [msg, setMsg] = useState('');

  async function load() {
    try {
      const [e, c, h] = await Promise.all([api.entries(filter || undefined), api.verifyChain(), api.health()]);
      setEntries(e);
      setChain(c);
      setHealth(h);
    } catch {
      setMsg('Server not reachable');
    }
    dialog.refresh();
  }
  useEffect(() => {
    load();
  }, [filter, state.employers.length]);
  useEffect(() => setProfile(profileInfo.profile || { name: '', lang: 'hi', state: '' }), [profileInfo]);

  const run = async (fn, done) => {
    setBusy(true);
    try {
      await fn();
      if (done) setMsg(done);
    } catch (e) {
      setMsg(e.message);
    }
    setBusy(false);
    load();
  };

  const last = state.log.slice(-6);

  return (
    <div className="screen helper">
      <header className="topbar">
        <button className="btn ghost small" onClick={() => go('/')}>← Bol Hisaab</button>
        <h1 className="helper-title">Helper · सहायक</h1>
      </header>

      <section className="panel status-row">
        <span className={`tag ${chain && chain.ok ? 'ok' : 'bad'}`}>
          <ShieldIcon /> Ledger {chain ? (chain.ok ? `verified (${chain.count} records)` : `BROKEN at #${chain.brokenAt}`) : '…'}
        </span>
        <span className="tag">LLM: {health ? health.llm : '…'}</span>
        <span className="tag">Speech: {state.speechNetworkDown ? 'offline' : 'browser (Web Speech API)'}</span>
        {state.queued > 0 && <span className="tag warn">{state.queued} entries waiting to sync</span>}
      </section>

      <section className="panel">
        <h2>Employers · मालिक</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Name</th><th className="n">Daily wage</th><th className="n">Days</th><th className="n">Earned</th><th className="n">Received</th><th className="n">Balance</th><th>Employer said</th><th /></tr>
            </thead>
            <tbody>
              {state.employers.map((e) => (
                <tr key={e.id}>
                  <td><span className="dot" style={{ background: e.color }} /> {e.name}</td>
                  <td className="n">{e.daily_wage ? '₹' + amt(e.daily_wage) : '–'}</td>
                  <td className="n">{e.days}</td>
                  <td className="n">₹{amt(e.due)}</td>
                  <td className="n">₹{amt(e.paid + e.advance)}</td>
                  <td className={`n ${e.balance > 0 ? 'owed' : ''}`}><b>₹{amt(e.balance)}</b></td>
                  <td>{e.response ? (e.response.response === 'confirm' ? '✔ confirmed' : '✖ disputed') : '—'}</td>
                  <td>
                    <button
                      className="btn small"
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          const st = await api.statement(e.id);
                          window.open(st.url, '_blank', 'noopener');
                        })
                      }
                    >
                      Statement / PDF
                    </button>
                  </td>
                </tr>
              ))}
              {!state.employers.length && (
                <tr><td colSpan="8">No entries yet. Speak on the home screen, or load demo data below.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Entries · हिसाब</h2>
          <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter by employer">
            <option value="">All employers</option>
            {state.employers.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </div>
        <p className="muted">Edits never overwrite: the old record is cancelled and a corrected one is added, so the history stays verifiable.</p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>#</th><th>Date</th><th>Employer</th><th>Type</th><th className="n">Due</th><th className="n">Paid</th><th className="n">Adv.</th><th>Heard</th><th /></tr>
            </thead>
            <tbody>
              {entries.map((e) => {
                const dead = !!e.deleted_at || e.type === 'void';
                const ed = editing && editing.id === e.id;
                return (
                  <tr key={e.id} className={dead ? 'dead' : ''}>
                    <td>{e.id}</td>
                    <td>{ed ? <input type="date" value={editing.work_date} onChange={(x) => setEditing({ ...editing, work_date: x.target.value })} /> : e.work_date}</td>
                    <td>{e.employer_name}</td>
                    <td>{e.type === 'void' ? `cancels #${e.voids_id}` : e.type}{e.type === 'work' ? ` · ${e.day_fraction}d` : ''}</td>
                    {['amount_due', 'amount_paid', 'amount_advance'].map((k) => (
                      <td key={k} className="n">
                        {ed && editable(e.type, k) ? (
                          <input className="num" type="number" min="0" value={editing[k]} onChange={(x) => setEditing({ ...editing, [k]: x.target.value })} />
                        ) : e[k] ? '₹' + amt(e[k]) : '–'}
                      </td>
                    ))}
                    <td className="heard-cell" title={e.transcript}>{e.transcript}</td>
                    <td className="actions">
                      {!dead && !ed && (
                        <>
                          <button className="btn small ghost" onClick={() => setEditing({ ...e })}>Edit</button>
                          <button className="btn small ghost" onClick={() => confirm(`Cancel entry #${e.id}?`) && run(() => api.cancelEntry(e.id), `Entry #${e.id} cancelled`)}>Cancel</button>
                        </>
                      )}
                      {ed && (
                        <>
                          <button
                            className="btn small"
                            onClick={() =>
                              run(async () => {
                                await api.updateEntry(e.id, {
                                  work_date: editing.work_date,
                                  amount_due: Number(editing.amount_due),
                                  amount_paid: Number(editing.amount_paid),
                                  amount_advance: Number(editing.amount_advance),
                                });
                                setEditing(null);
                              }, `Entry #${e.id} corrected`)
                            }
                          >
                            Save
                          </button>
                          <button className="btn small ghost" onClick={() => setEditing(null)}>✕</button>
                        </>
                      )}
                      {dead && e.type !== 'void' && <span className="muted">cancelled</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <h2>Backup text input <span className="muted">(for testing / demos when the speech service is unavailable)</span></h2>
        <form
          className="typed"
          onSubmit={(e) => {
            e.preventDefault();
            dialog.handleText(text);
            setText('');
          }}
        >
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Aaj Verma ji ke yahan kaam kiya, 600 banta tha, 400 mila" />
          <button className="btn" type="submit">Send</button>
          <button className="btn ghost" type="button" onClick={() => go('/')}><MicIcon size={20} /> Use voice</button>
        </form>
        {last.length > 0 && (
          <ul className="convo">
            {last.map((m, i) => <li key={i} className={m.who}>{m.who === 'user' ? '🧑 ' : '🔊 '}{m.text}</li>)}
          </ul>
        )}
        {state.share && (
          <p>
            <a className="btn" href={state.share.whatsapp} target="_blank" rel="noopener noreferrer">Open WhatsApp</a>{' '}
            <a href={state.share.url} target="_blank" rel="noopener noreferrer">{state.share.url}</a>
          </p>
        )}
      </section>

      <section className="panel">
        <h2>Worker profile · प्रोफ़ाइल</h2>
        <form
          className="profile-form"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              await api.saveProfile(profile);
              await onProfile();
            }, 'Profile saved');
          }}
        >
          <label>Name <input value={profile.name || ''} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /></label>
          <label>
            Language
            <select value={profile.lang || 'hi'} onChange={(e) => setProfile({ ...profile, lang: e.target.value })}>
              <option value="hi">हिंदी Hindi</option>
              <option value="te">తెలుగు Telugu</option>
              <option value="kn">ಕನ್ನಡ Kannada</option>
            </select>
          </label>
          <label>
            State (minimum-wage hint)
            <select value={profile.state || ''} onChange={(e) => setProfile({ ...profile, state: e.target.value })}>
              <option value="">— not set —</option>
              {profileInfo.states.map((s) => <option key={s.id} value={s.id}>{s.label} (₹{s.unskilled_daily}{s.verify ? ', unverified' : ''})</option>)}
            </select>
          </label>
          <button className="btn" type="submit" disabled={busy}>Save</button>
        </form>
      </section>

      <section className="panel">
        <h2>Demo data</h2>
        <p className="muted">Loads 3 employers and about 3 weeks of entries, including an old unpaid job that triggers the 30-day helpline nudge.</p>
        <div className="row">
          <button className="btn" disabled={busy} onClick={() => run(async () => { await api.seed(); await onProfile(); }, 'Demo data loaded')}>Load demo data</button>
          <button className="btn ghost" disabled={busy} onClick={() => confirm('Delete all entries and employers?') && run(() => api.reset(false), 'All entries cleared')}>Reset entries</button>
          <button className="btn ghost" disabled={busy} onClick={() => confirm('Delete everything including the profile?') && run(async () => { await api.reset(true); location.href = '/'; })}>Full reset</button>
        </div>
        {msg && <p className="msg" role="status">{msg}</p>}
      </section>
    </div>
  );
}

function editable(type, key) {
  if (type === 'work') return key === 'amount_due' || key === 'amount_paid';
  if (type === 'payment') return key === 'amount_paid';
  if (type === 'advance') return key === 'amount_advance';
  return false;
}
