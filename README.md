# Bol Hisaab · बोल हिसाब

**A voice-only wage diary for India's daily-wage workers.** Speak your day's work and payment in Hindi, Hinglish, Telugu or Kannada. The app reads it back, waits for "haan", keeps the balance for every employer, answers "Verma ji se kitna lena hai?" out loud, and sends the employer a tamper-evident statement on WhatsApp that they can confirm with one tap.

About 12 crore Indians are casual workers paid by the day, often in cash and in part ("baaki baad mein"). Many cannot read or write comfortably, so there is no record, and disputed wages are simply lost. A typed app is useless to them; **voice in and voice out is the only interface that works**.

Built for *India Runs on Voice* (Scaler × Wispr Flow), theme: **livelihoods and small business**. Team **C-Coders**.

**Live demo:** https://bol-hisaab.onrender.com (open in Chrome and allow the mic; free hosting, so the first load after a quiet spell can take ~50 seconds. It is one shared demo ledger, reset to the demo data every hour and on every restart.)

**Demo video:** https://www.youtube.com/watch?v=mY2SXKsqDYw  
**Pitch deck:** https://drive.google.com/file/d/1TpYj-R9uOUsQpz-DtnamrGdUll5XHTya/view?usp=sharing

---

## Run it

```bash
docker compose up
```

Open **http://localhost:3000 in Chrome (or Edge)** and allow the microphone. No `.env` and no API keys are needed.

- First launch: pick your language, say your name, optionally your state.
- Want data straight away? Open the **Helper** screen (list icon, top right) → **Load demo data**.

## Try saying

| You say | What happens |
|---|---|
| "Aaj Verma ji ki site pe poora din kaam kiya, 600 banta tha, 400 mila" | Read-back: "Verma ji, aaj, poora din. 600 mein se 400 mila, 200 baaki. Sahi hai?" → say "haan" → saved |
| "Nahi, 500 mila" (during the read-back) | Only the paid amount changes, then it reads back again |
| "Verma ji se kitna lena hai?" | Speaks the balance and shows a big ₹ figure |
| "Sab milake kitna baaki hai?" / "Is hafte kitna kamaya?" | Total across employers / weekly summary |
| "Verma ji ko hisaab bhejo" / "Verma ji ko yaad dilao" | WhatsApp statement or polite reminder with a verifiable link |
| "Pichla hatao" | Asks to confirm, then undoes the last entry (recorded, never silently deleted) |
| "Kal Sharma ji ke yahan aadha din, 300 mile" | Half day, yesterday; fills the due amount from Sharma ji's usual wage and says so |
| "ఈ రోజు వర్మ గారి దగ్గర పని చేశాను, 600 రావాలి, 400 వచ్చాయి" | Same flow in Telugu |
| "ಇವತ್ತು ವರ್ಮ ಅವರ ಹತ್ತಿರ ಕೆಲಸ ಮಾಡಿದೆ, 600 ಬರಬೇಕು, 400 ಸಿಕ್ಕಿತು" | Same flow in Kannada |

Hindi numbers like *dedh sau* (150), *dhai hazaar* (2,500), *saadhe teen sau* (350), *sava sau* (125) and *paune do sau* (175) work, in Latin or Devanagari.

## What makes it work in the real world

- **Read-back, confirm, correct.** Nothing is saved without a spoken or tapped "yes". Corrections change only the slot you name ("naam Sharma ji hai", "aadha din tha").
- **Asks one thing at a time.** Missing the amount? "Kitna paisa mila?" Missing the employer? "Verma ji ke liye?" (suggests the last one).
- **Error handling.** Unclear audio → "Awaaz saaf nahi aayi…"; two misses → one-question-at-a-time mode. Paid more than due, or a daily wage above ₹5,000 or below ₹50 → "Pakka?". A similar but not identical name → "Verma ji, wahi purane wale?". Mic blocked, no speech, unsupported browser: each has its own message and recovery.
- **Mixed language.** Devanagari, Telugu and Kannada script are transliterated to one phonetic key, so "baaki", "baki" and "बाकी" all mean the same thing.
- **Tamper-evident ledger.** Every entry stores `sha256(previous hash + entry)`. Undo and helper edits append "void" records instead of rewriting history.
- **Employer confirmation.** The WhatsApp link opens `/s/<code>`: a bilingual statement with a live "Verified / Changed" check and **✔ Yes, correct / ✖ Disputed** buttons for the employer. The worker hears "Verma ji ne hisaab maan liya hai" the next time they ask. A record both sides agreed to is far stronger than a private diary.
- **Wage-theft nudges.** Money owed for 14+ days: "Yaad dilaun?" (one tap sends a reminder). 30+ days: suggests a labour helpline.
- **Printable statement.** The statement page prints as a clean PDF, ready to take to a union, NGO or labour office.
- **Works on a cheap phone, even with bad network.** Installable PWA. If the server is unreachable, the same rule-based parser runs in the browser and entries queue locally until the network returns.
- **Built for non-readers.** One big mic button, colour chips per employer, a big ₹ number, green tick and red cross, a "repeat" button, large yes/no buttons. No paragraphs on the home screen.

## Architecture

```
 Chrome / Edge (phone or laptop)                         Docker container (Node 20, port 3000)
┌─────────────────────────────────────────┐            ┌──────────────────────────────────────────┐
│ Web Speech API  (hi-IN / te-IN / kn-IN) │  text      │ Express                                  │
│   ↓ transcript + alternatives           │ ─────────► │  POST /api/understand                    │
│ Dialog state machine (web/src/dialog)   │            │   └ rule NLU (server/nlu)                │
│   IDLE→LISTENING→THINKING→ASK/CONFIRM   │ ◄───────── │      numbers · dates · employers · intents│
│ speechSynthesis read-back (rate 0.9)    │ intent,    │   └ optional LLM fallback (only if key)   │
│ Offline: same NLU runs in the browser,  │ slots,     │  /api/entries  → SQLite + SHA-256 chain   │
│ entries queued in localStorage          │ missing    │  /api/statements → snapshot + verify      │
└─────────────────────────────────────────┘            │  /s/:code  public statement page          │
                     │ WhatsApp share (wa.me link)     │  data volume: /app/data/bolhisaab.db      │
                     ▼                                 └──────────────────────────────────────────┘
          Employer opens /s/:code → ✔ confirm / ✖ dispute
```

- `server/nlu/` — transliteration + phonetic keys, spoken numbers (Hindi, English, Telugu, Kannada), dates, fuzzy employer matching (Jaro-Winkler), intent rules, slot filling. Pure JS, shared with the browser.
- `server/ledger/` — balances, weekly summary, nudges, sanity checks, hash chain.
- `server/speech/responses.js` — every spoken line in Hindi (Hinglish), Telugu and Kannada.
- `web/src/dialog/machine.js` — the conversation.

### Runs without keys vs. with a key

| | No key (default) | `LLM_API_KEY` set |
|---|---|---|
| Speech in/out | Browser (free) | Same |
| Understanding | Rule-based parser, offline-capable | Rules first; LLM only when rule confidence < 0.6. LLM output is validated and re-parsed by the rules, so it can never bypass checks |
| Everything else | Works | Same |

`GET /api/health` shows `"llm": "key not set"` or `"enabled"`. See `.env.example`.

## Dependencies and risks

| Depends on | If it gets costly or disappears |
|---|---|
| Browser speech recognition (Chrome/Edge Web Speech API; free; audio is processed by the browser vendor; needs internet) | Swap in a self-hosted Indic speech model (AI4Bharat IndicConformer, Bhashini APIs). The rest of the app only needs a transcript. |
| Browser text-to-speech | Already optional: when a Telugu/Kannada voice is missing, the reply is shown on screen. Can be replaced with self-hosted Indic TTS. |
| Optional LLM | Never required. Network down or key removed → rules only. |
| WhatsApp share links | Plain `wa.me` links; the statement page also works by SMS or any link. |

## Development

```bash
npm install && npm --prefix web install
npm run build:web        # builds the React app into server/public
npm start                # http://localhost:3000
npm test                 # 139 tests: parser (Hindi, Devanagari, Telugu, Kannada), ledger, hash chain
```

`npm test` also passes inside the container: `docker compose exec app npm test`.

## Before relying on it, please verify

- `server/config/minWages.json` and `helplines.json` contain **placeholder** figures marked `"verify": true`. Fill them in from official notifications.
- Telugu and Kannada spoken lines should be reviewed by native speakers.

## Team C-Coders

- Rishi Navroop
- Aashrith MP
- Prasad A M
