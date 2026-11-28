// Conversation state machine.
//   IDLE -> LISTENING -> THINKING -> (ask a slot | read back + confirm | speak an answer) -> IDLE
// Nothing is ever saved without a spoken (or tapped) "yes". The app never listens while it speaks.
import { understand as localUnderstand, finalize, newEntry } from '@shared/nlu/index.js';
import * as R from '@shared/speech/responses.js';
import { api, todayLocal, store } from '../api.js';

const LOW_CONFIDENCE = 0.45;
const NUDGE_KEY = 'bh_nudge_day';

export function createDialog({ recognizer, speaker, chime }) {
  let s = {
    phase: 'IDLE', // IDLE | LISTENING | THINKING | SPEAKING
    lang: 'hi',
    profile: null,
    minWage: null,
    interim: '',
    heard: '',
    say: '',
    display: null,
    awaiting: null,
    pending: null,
    suggestEmployer: null,
    unlabeled: null,
    queryIntent: null,
    lastEmployer: null,
    failures: 0,
    silent: 0,
    slotMode: false,
    share: null,
    employers: [],
    nudges: [],
    helpline: null,
    nudgeTarget: null,
    undoTarget: null,
    offline: false,
    micBlocked: false,
    speechNetworkDown: false,
    queued: api.queued(),
    log: [],
    lastSource: 'rules',
  };
  const subs = new Set();
  const set = (patch) => {
    s = { ...s, ...patch };
    subs.forEach((f) => f(s));
  };
  const L = () => R.t(s.lang);
  const today = () => todayLocal();
  const log = (who, text) => set({ log: [...s.log, { who, text, at: Date.now() }].slice(-40) });
  const clearFlow = () => set({ awaiting: null, pending: null, suggestEmployer: null, unlabeled: null, queryIntent: null, slotMode: false, undoTarget: null, nudgeTarget: null });

  // ---------- data ----------
  async function refresh() {
    try {
      const list = await api.employers();
      set({ employers: list });
    } catch {
      set({ employers: api.cachedEmployers() });
    }
    try {
      const n = await api.nudges();
      set({ nudges: n.nudges, helpline: n.helpline });
    } catch {
      /* offline */
    }
    try {
      const sent = await api.flushQueue();
      if (sent) {
        set({ employers: await api.employers() });
      }
    } catch {
      /* still offline */
    }
    set({ queued: api.queued() });
  }

  function setProfile(profile, minWage) {
    set({ profile, minWage: minWage ?? null, lang: (profile && profile.lang) || s.lang });
  }

  // ---------- speech ----------
  async function speak(text, { listen = false, display } = {}) {
    if (display !== undefined) set({ display });
    set({ phase: 'SPEAKING', say: text });
    log('app', text);
    const myTurn = ++turn;
    await speaker.speak(text, s.lang);
    if (myTurn !== turn) return; // interrupted by a tap
    if (listen && recognizer.supported && !s.micBlocked) startListening();
    else set({ phase: 'IDLE' });
  }
  let turn = 0;

  function startListening() {
    turn++;
    speaker.cancel();
    if (!recognizer.supported) return set({ phase: 'IDLE' });
    set({ phase: 'LISTENING', interim: '', share: s.share });
    chime.listen();
    recognizer.start({
      lang: R.LANGS[s.lang].code,
      onInterim: (t) => set({ interim: t }),
      onResult: (alts) => heard(alts),
      onError: (code) => recError(code),
      onNoResult: () => recError('no-speech'),
    });
  }

  function micTap() {
    chime.unlock();
    if (s.phase === 'LISTENING') {
      recognizer.stop();
      return;
    }
    if (s.phase === 'THINKING') return;
    startListening();
  }

  function stopAll() {
    turn++;
    recognizer.abort();
    speaker.cancel();
    set({ phase: 'IDLE', interim: '' });
  }

  function repeat() {
    chime.unlock();
    if (s.say) speak(s.say, { listen: !!s.awaiting });
  }

  async function recError(code) {
    if (code === 'not-allowed' || code === 'service-not-allowed') {
      set({ micBlocked: true, phase: 'IDLE' });
      chime.error();
      return speak(L().micDenied, { display: { kind: 'mic' } });
    }
    if (code === 'network') {
      set({ speechNetworkDown: true, phase: 'IDLE', display: { kind: 'cross', text: L().unclear } });
      return;
    }
    if (code === 'no-speech' || code === 'audio-capture') {
      const n = s.silent + 1;
      set({ silent: n });
      // Ask again once, then stop listening and wait for a tap (keeps any half-filled entry).
      return speak(L().noSpeech, { listen: n < 2 && !!s.awaiting, display: { kind: 'hint', text: L().noSpeech } });
    }
    set({ phase: 'IDLE' });
  }

  function context() {
    return {
      awaiting: s.awaiting,
      pending: s.pending,
      lastEmployer: s.lastEmployer,
      suggestEmployer: s.suggestEmployer,
      unlabeled: s.unlabeled,
      queryIntent: s.queryIntent,
      today: today(),
    };
  }

  async function heard(alts) {
    const text = alts[0].text;
    set({ phase: 'THINKING', heard: text, interim: '', silent: 0 });
    log('user', text);
    const ctx = context();
    let r;
    try {
      r = await api.understand({ text, lang: s.lang, context: { ...ctx, asrConfidence: alts[0].confidence }, alternatives: alts.slice(1) });
      if (s.offline) set({ offline: false });
    } catch {
      // Server unreachable: the same rules run in the browser.
      r = localUnderstand(text, s.lang, { ...ctx, asrConfidence: alts[0].confidence }, s.employers, { minWage: s.minWage });
      set({ offline: true });
    }
    set({ lastSource: r.source });
    try {
      await act(r);
    } catch (e) {
      console.error(e);
      chime.error();
      speak(L().error, { display: { kind: 'cross', text: L().error } });
    }
  }

  /** Typed input (helper backup box). Goes through exactly the same path as speech. */
  function handleText(text) {
    if (!text || !text.trim()) return;
    stopAll();
    heard([{ text: text.trim(), confidence: 0 }]);
  }

  // ---------- decisions ----------
  async function act(r) {
    const { intent } = r;
    if (intent === 'UNKNOWN' || r.confidence < LOW_CONFIDENCE) return unclear();
    set({ failures: 0 });
    switch (intent) {
      case 'LOG_WORK':
      case 'LOG_PAYMENT':
      case 'LOG_ADVANCE':
        set({ share: null });
        return proceed(r);
      case 'CORRECTION':
        if (r.reask) return askSlot(r.reask, r.entry || s.pending);
        if (r.slots && r.slots.amount_unlabeled != null && r.entry && r.entry.type === 'work') {
          set({ unlabeled: r.slots.amount_unlabeled });
          return askSlot('amount_kind', r.entry, { amount: r.slots.amount_unlabeled });
        }
        return proceed(r);
      case 'CONFIRM_YES':
        return onYes(r);
      case 'CONFIRM_NO':
        return onNo(r);
      case 'QUERY_BALANCE':
      case 'SHARE_STATEMENT':
      case 'REMIND':
        return employerAction(intent, r.slots && r.slots.employer);
      case 'QUERY_TOTAL':
        return answerTotal();
      case 'WEEKLY_SUMMARY':
        return answerWeek();
      case 'UNDO_LAST':
        return askUndo();
      case 'HELP':
        clearFlow();
        return speak(L().help, { display: { kind: 'help' } });
      default:
        return unclear();
    }
  }

  async function unclear() {
    const f = s.failures + 1;
    set({ failures: f });
    chime.error();
    if (f >= 2 && !s.pending) {
      // Two misses in a row: switch to one-question-at-a-time mode, starting with the employer.
      const e = newEntry('work', today());
      set({ failures: 0, slotMode: true, pending: e, awaiting: 'employer' });
      return speak(`${L().slotMode} ${L().askEmployer.work}`, { listen: true, display: { kind: 'question', slot: 'employer', entry: e } });
    }
    if (f >= 2 && s.awaiting) {
      set({ failures: 0 });
      return speak(`${L().unclear} ${s.say}`, { listen: true });
    }
    return speak(L().unclear, { listen: !!s.awaiting, display: { kind: 'cross', text: L().unclear } });
  }

  function proceed(r) {
    const e = r.entry;
    if (!e) return unclear();
    set({ pending: e, unlabeled: null });
    if (r.missing && r.missing.length) {
      const slot = r.missing[0];
      return askSlot(slot, e, { suggest: slot === 'employer' ? r.suggestEmployer : null });
    }
    const check = (r.warnings || []).find((w) => w.ask);
    if (check) {
      set({ awaiting: `check_${check.kind}` });
      return speak(R.warningText(s.lang, check), { listen: true, display: { kind: 'entry', entry: e, warn: check.kind } });
    }
    const minWage = (r.warnings || []).some((w) => w.kind === 'minwage');
    set({ awaiting: 'confirm', pending: { ...e, minWageHint: minWage } });
    return speak(R.readBack(s.lang, e, today()), { listen: true, display: { kind: 'entry', entry: e } });
  }

  function askSlot(slot, entry, extra = {}) {
    const map = { employer: extra.suggest ? 'employer_suggest' : 'employer', employer_confirm: 'employer_confirm' };
    set({ pending: entry || s.pending, awaiting: map[slot] || slot, suggestEmployer: extra.suggest || null });
    return speak(R.questionFor(s.lang, slot, entry, extra), { listen: true, display: { kind: 'question', slot, entry } });
  }

  async function onYes(r) {
    const a = s.awaiting;
    if (a === 'confirm' && s.pending) return save(s.pending);
    if ((a === 'employer_confirm' || a === 'employer_suggest' || (a && a.startsWith('check_'))) && r.entry) return proceed(r);
    if (a === 'undo_confirm') return doUndo();
    if (a === 'nudge_remind' && s.nudgeTarget) return employerAction('REMIND', { id: s.nudgeTarget.employerId, name: s.nudgeTarget.name });
    clearFlow();
    return speak(L().help, { display: { kind: 'help' } });
  }

  async function onNo() {
    const a = s.awaiting;
    if (a === 'confirm' || (a && a.startsWith('check_'))) {
      set({ awaiting: 'which' });
      return speak(L().which, { listen: true, display: { kind: 'question', slot: 'which', entry: s.pending } });
    }
    if (a === 'amount_paid' && s.pending && s.pending.type === 'work') {
      // "Kitna mila?" -> "Nahi" means nothing was paid.
      return proceed({ ...finalize({ ...s.pending, amount_paid: 0 }, s.employers, { minWage: s.minWage }) });
    }
    clearFlow();
    chime.error();
    return speak(L().cancelled, { display: { kind: 'cross', text: L().cancelled } });
  }

  async function save(entry) {
    const emp = entry.employer;
    const body = {
      employer_id: emp.id != null && (emp.match === 'exact' || (entry.acks && entry.acks.employer)) ? emp.id : undefined,
      employer_name: emp.match === 'new' ? emp.name || emp.spoken : emp.name,
      type: entry.type,
      work_date: entry.date,
      day_fraction: entry.day_fraction,
      amount_due: entry.amount_due || 0,
      amount_paid: entry.amount_paid || 0,
      amount_advance: entry.amount_advance || 0,
      transcript: (entry.transcripts || []).join(' | '),
    };
    const res = await api.saveEntry(body);
    chime.success();
    clearFlow();
    if (res.queued) {
      set({ queued: api.queued() });
      return speak(L().offlineSaved, { display: { kind: 'tick', text: L().offlineSaved } });
    }
    const name = res.employer.name;
    set({ lastEmployer: { id: res.employer.id, name, name_key: res.employer.name_key, match: 'exact' } });
    refresh();
    const b = res.summary.balance;
    let text = `${L().saved} ${b > 0 ? L().savedOwed(name, R.amt(b)) : b === 0 ? L().savedZero(name) : ''}`;
    if (entry.minWageHint) text += ` ${L().minWage}`;
    return speak(text.trim(), { display: { kind: 'tick', employer: res.employer, amount: b } });
  }

  async function employerAction(intent, emp) {
    set({ share: null });
    if (!emp) {
      set({ awaiting: 'query_employer', queryIntent: intent, pending: null });
      return speak(L().askEmployer.query, { listen: true, display: { kind: 'question', slot: 'employer' } });
    }
    clearFlow();
    if (emp.id == null) {
      chime.error();
      return speak(L().noEmployer(emp.name || emp.spoken), { display: { kind: 'cross', text: L().noEmployer(emp.name || emp.spoken) } });
    }
    const known = s.employers.find((e) => e.id === emp.id);
    set({ lastEmployer: { id: emp.id, name: known ? known.name : emp.name, match: 'exact' } });
    if (intent === 'QUERY_BALANCE') {
      const b = await api.balance(emp.id);
      let text = R.balanceText(s.lang, b.employer.name, b);
      if (known && known.response) {
        text += ' ' + (known.response.response === 'confirm' ? L().employerConfirmed(b.employer.name) : L().employerDisputed(b.employer.name));
      }
      return speak(text, { display: { kind: 'amount', employer: b.employer, amount: b.balance, days: b.pendingDays, response: known && known.response } });
    }
    const st = await api.statement(emp.id);
    const message = intent === 'SHARE_STATEMENT' ? st.whatsappText : st.reminderText;
    const share = {
      kind: intent === 'SHARE_STATEMENT' ? 'statement' : 'remind',
      whatsapp: `https://wa.me/?text=${encodeURIComponent(message)}`,
      url: st.url,
      message,
      employer: known || { id: emp.id, name: emp.name },
      amount: st.totals.balance,
    };
    set({ share });
    const name = share.employer.name;
    return speak(intent === 'SHARE_STATEMENT' ? L().share(name) : L().remind(name), { display: { ...share, shareKind: share.kind, kind: 'share' } });
  }

  async function answerTotal() {
    clearFlow();
    const list = await api.employers();
    set({ employers: list });
    const owed = list.filter((e) => e.balance > 0);
    return speak(R.totalText(s.lang, list), {
      display: { kind: 'total', items: owed, amount: owed.reduce((a, e) => a + e.balance, 0) },
    });
  }

  async function answerWeek() {
    clearFlow();
    const w = await api.summary();
    return speak(R.weeklyText(s.lang, w), { display: { kind: 'week', week: w } });
  }

  async function askUndo() {
    const last = await api.lastEntry();
    if (!last) {
      clearFlow();
      return speak(L().undoNothing, { display: { kind: 'cross', text: L().undoNothing } });
    }
    clearFlow();
    set({ awaiting: 'undo_confirm', undoTarget: last });
    return speak(L().undoAsk(R.entrySummary(s.lang, last, today())), { listen: true, display: { kind: 'undo', entry: last } });
  }

  async function doUndo() {
    const res = await api.undo();
    clearFlow();
    refresh();
    chime.success();
    return speak(L().undone(R.entrySummary(s.lang, res.voided, today())), { display: { kind: 'undone', entry: res.voided } });
  }

  // ---------- taps (for people who prefer touching a picture over speaking) ----------
  function tapEmployer(emp) {
    chime.unlock();
    stopAll();
    employerAction('QUERY_BALANCE', { id: emp.id, name: emp.name });
  }

  function tapYes() {
    chime.unlock();
    stopAll();
    heard([{ text: 'haan', confidence: 1 }]);
  }
  function tapNo() {
    chime.unlock();
    stopAll();
    heard([{ text: 'nahi', confidence: 1 }]);
  }

  function nudgeToday() {
    return store.get(NUDGE_KEY, '') === today();
  }
  function playNudge(n) {
    chime.unlock();
    stopAll();
    store.set(NUDGE_KEY, today());
    clearFlow();
    if (n.level === 'helpline' && s.helpline) {
      set({ awaiting: 'nudge_remind', nudgeTarget: n });
      return speak(`${L().helpline(n.name, s.helpline.number)} ${L().nudge(n.name, R.amt(n.balance), n.weeks)}`, {
        listen: true,
        display: { kind: 'nudge', nudge: n, helpline: s.helpline },
      });
    }
    set({ awaiting: 'nudge_remind', nudgeTarget: n });
    return speak(L().nudge(n.name, R.amt(n.balance), n.weeks), { listen: true, display: { kind: 'nudge', nudge: n } });
  }

  function setLang(lang) {
    set({ lang });
  }

  return {
    get: () => s,
    subscribe(f) {
      subs.add(f);
      return () => subs.delete(f);
    },
    refresh,
    setProfile,
    setLang,
    micTap,
    stopAll,
    repeat,
    speak,
    handleText,
    tapEmployer,
    tapYes,
    tapNo,
    playNudge,
    nudgeToday,
    retryMic: () => {
      set({ micBlocked: false });
      startListening();
    },
  };
}
