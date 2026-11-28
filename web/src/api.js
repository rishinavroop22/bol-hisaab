// Thin API client with an offline queue for entries.
const QUEUE_KEY = 'bh_queue_v1';
const EMP_KEY = 'bh_employers_v1';

const pad = (n) => String(n).padStart(2, '0');
export const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const store = {
  get(k, fallback) {
    try {
      const v = localStorage.getItem(k);
      return v ? JSON.parse(v) : fallback;
    } catch {
      return fallback;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {
      /* storage unavailable */
    }
  },
};

export class OfflineError extends Error {}

async function req(method, url, body) {
  let r;
  try {
    r = await fetch(url, {
      method,
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new OfflineError('offline');
  }
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    const e = new Error(j.error || r.statusText);
    e.status = r.status;
    throw e;
  }
  return r.json();
}

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

export const api = {
  health: () => req('GET', '/api/health'),
  profile: () => req('GET', '/api/profile'),
  saveProfile: (p) => req('PUT', '/api/profile', p),
  understand: (body) => req('POST', '/api/understand', body),
  async employers() {
    try {
      const list = await req('GET', '/api/employers');
      store.set(EMP_KEY, list);
      return list;
    } catch (e) {
      if (e instanceof OfflineError) return store.get(EMP_KEY, []);
      throw e;
    }
  },
  cachedEmployers: () => store.get(EMP_KEY, []),
  /** Save an entry. If the server is unreachable, queue it and return { queued: true }. */
  async saveEntry(body) {
    const payload = { ...body, client_id: body.client_id || uid() };
    try {
      return await req('POST', '/api/entries', payload);
    } catch (e) {
      if (!(e instanceof OfflineError)) throw e;
      store.set(QUEUE_KEY, [...store.get(QUEUE_KEY, []), payload]);
      return { queued: true };
    }
  },
  queued: () => store.get(QUEUE_KEY, []).length,
  async flushQueue() {
    const q = store.get(QUEUE_KEY, []);
    if (!q.length) return 0;
    const left = [];
    let sent = 0;
    for (const item of q) {
      try {
        await req('POST', '/api/entries', item);
        sent++;
      } catch (e) {
        if (e instanceof OfflineError) left.push(item);
        // validation errors are dropped (they would never succeed)
      }
    }
    store.set(QUEUE_KEY, left);
    return sent;
  },
  lastEntry: () => req('GET', '/api/entries/last'),
  undo: () => req('DELETE', '/api/entries/last'),
  entries: (employerId) => req('GET', '/api/entries' + (employerId ? `?employerId=${employerId}` : '')),
  updateEntry: (id, patch) => req('PUT', `/api/entries/${id}`, patch),
  cancelEntry: (id) => req('DELETE', `/api/entries/${id}`),
  updateEmployer: (id, patch) => req('PATCH', `/api/employers/${id}`, patch),
  balance: (id) => req('GET', `/api/balance/${id}`),
  summary: () => req('GET', `/api/summary?period=week&today=${todayLocal()}`),
  nudges: () => req('GET', `/api/nudges?today=${todayLocal()}`),
  statement: (employerId) => req('POST', '/api/statements', { employerId }),
  verifyChain: () => req('GET', '/api/chain/verify'),
  seed: () => req('POST', '/api/demo/seed', { today: todayLocal() }),
  reset: (profile = false) => req('POST', '/api/demo/reset', { profile }),
};

export { store };
