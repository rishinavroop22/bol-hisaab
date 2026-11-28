// Public, read-only statement page at /s/:code.
// Bilingual (Hindi + English), printable as a PDF the worker can take to a union or labour office,
// with buttons for the employer to confirm or dispute the record.
import { amt } from './speech/responses.js';

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const fmtDate = (iso) => {
  const d = new Date(iso + 'T00:00:00Z');
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
};
const fmtTime = (iso) => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) + ' IST';

export function renderStatementPage(data) {
  if (!data) {
    return page('Statement not found', `<main class="wrap"><h1>हिसाब नहीं मिला / Statement not found</h1><p>Please check the link.</p></main>`);
  }
  const { code, snapshot: s, verify, responses } = data;
  const t = s.totals;
  const last = responses[responses.length - 1];
  const rows = s.entries
    .map((e) => {
      const what =
        e.type === 'work'
          ? `काम / Work · ${e.day_fraction === 0.5 ? '½ दिन / half day' : e.day_fraction === 1 ? '1 दिन / full day' : `${e.day_fraction} दिन / days`}`
          : e.type === 'payment'
            ? 'भुगतान / Payment'
            : 'एडवांस / Advance';
      return `<tr>
        <td>${esc(fmtDate(e.work_date))}</td>
        <td>${what}<div class="heard">“${esc(e.transcript)}”</div></td>
        <td class="n">${e.amount_due ? '₹' + amt(e.amount_due) : '–'}</td>
        <td class="n">${e.amount_paid ? '₹' + amt(e.amount_paid) : '–'}</td>
        <td class="n">${e.amount_advance ? '₹' + amt(e.amount_advance) : '–'}</td>
      </tr>`;
    })
    .join('');

  const responseBlock = last
    ? `<div class="resp ${last.response}">
        ${last.response === 'confirm' ? '✔ मालिक ने हिसाब सही माना / Employer confirmed this statement' : '✖ मालिक ने हिसाब पर आपत्ति की / Employer disputed this statement'}
        <small>${esc(fmtTime(last.created_at))}${last.note ? ` · “${esc(last.note)}”` : ''}</small>
      </div>`
    : '';

  const body = `
<main class="wrap">
  <header>
    <div class="brand">बोल हिसाब · Bol Hisaab</div>
    <h1>मज़दूरी का हिसाब<br><span>Wage Statement</span></h1>
    <div class="meta">
      <div><b>मज़दूर / Worker:</b> ${esc(s.worker || '—')}</div>
      <div><b>मालिक / Employer:</b> ${esc(s.employer)}</div>
      <div><b>अवधि / Period:</b> ${t.firstDate ? `${esc(fmtDate(t.firstDate))} – ${esc(fmtDate(t.lastDate))}` : '—'}</div>
      <div><b>कोड / Code:</b> ${esc(code)}</div>
    </div>
  </header>

  <section class="verify ${verify.verified ? 'ok' : 'bad'}">
    <div class="vicon">${verify.verified ? '✔' : '!'}</div>
    <div>
      <b>${verify.verified ? 'सत्यापित / Verified' : 'बदला गया / Changed'}</b>
      <div>${verify.verified ? `प्रविष्टियाँ नहीं बदलीं / Entries unchanged since ${esc(fmtTime(verify.created_at))}` : esc(verify.message)}</div>
      <div class="hash">Ledger fingerprint (SHA-256): <code>${esc(data.head_hash)}</code></div>
    </div>
  </section>

  <section class="totals">
    <div><span>कुल कमाई<br><small>Total earned</small></span><b>₹${amt(t.due)}</b></div>
    <div><span>मिला<br><small>Received</small></span><b>₹${amt(t.paid)}</b></div>
    <div><span>एडवांस<br><small>Advance</small></span><b>₹${amt(t.advance)}</b></div>
    <div class="due"><span>बाकी<br><small>Balance due</small></span><b>₹${amt(t.balance)}</b></div>
  </section>

  <table>
    <thead><tr><th>तारीख / Date</th><th>विवरण / Details</th><th class="n">बनता / Due</th><th class="n">मिला / Paid</th><th class="n">एडवांस</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="5">No entries</td></tr>'}</tbody>
  </table>

  ${responseBlock}

  <section class="employer no-print" id="respond">
    <h2>मालिक के लिए / For the employer</h2>
    <p>क्या यह हिसाब सही है? / Is this statement correct?</p>
    <div class="btns">
      <button class="yes" data-r="confirm">✔ हाँ, सही है<br><small>Yes, correct</small></button>
      <button class="no" data-r="dispute">✖ नहीं, गलत है<br><small>No, disputed</small></button>
    </div>
    <textarea id="note" maxlength="500" placeholder="टिप्पणी (वैकल्पिक) / Note (optional)"></textarea>
    <p id="msg" role="status"></p>
  </section>

  <div class="actions no-print">
    <button onclick="window.print()">🖨 प्रिंट / PDF सेव करें · Print or save as PDF</button>
  </div>

  <footer>
    <p>यह हिसाब मज़दूर ने अपनी आवाज़ में रोज़ दर्ज किया। हर प्रविष्टि पिछली प्रविष्टि के हैश से जुड़ी है, इसलिए बाद में बदलाव पकड़ा जाता है।</p>
    <p>Recorded daily by the worker's own voice in Bol Hisaab. Each entry is chained to the previous one with a SHA-256 hash, so any later edit is detectable. Generated ${esc(fmtTime(s.generated_at))}. Verify: <code>/api/statements/${esc(code)}/verify</code></p>
  </footer>
</main>
<script>
document.querySelectorAll('#respond button').forEach(function (b) {
  b.addEventListener('click', function () {
    var msg = document.getElementById('msg');
    msg.textContent = '...';
    fetch('/api/statements/${esc(code)}/respond', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ response: b.dataset.r, note: document.getElementById('note').value })
    }).then(function (r) { return r.json(); }).then(function () {
      msg.textContent = 'धन्यवाद! जवाब दर्ज हो गया। / Thank you, your response is recorded.';
      setTimeout(function () { location.reload(); }, 1200);
    }).catch(function () { msg.textContent = 'Error. Please try again.'; });
  });
});
</script>`;
  return page(`Wage statement ${code}`, body);
}

function page(title, body) {
  return `<!doctype html><html lang="hi"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(title)} · Bol Hisaab</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&family=Noto+Sans+Devanagari:wght@400;600;700&display=swap">
<style>
:root{--ink:#1d1a16;--muted:#6b6358;--bg:#fff8ee;--card:#fff;--line:#eadfce;--green:#1f7a3a;--red:#b42318;--accent:#e8590c}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 Inter,"Noto Sans Devanagari",system-ui,-apple-system,"Segoe UI","Noto Sans","Nirmala UI",sans-serif;-webkit-font-smoothing:antialiased}
.wrap{max-width:860px;margin:0 auto;padding:28px 18px 48px}
.brand{color:var(--accent);font-weight:700;letter-spacing:.04em;font-size:14px;text-transform:uppercase}
h1{font-size:32px;line-height:1.15;margin:8px 0 16px;letter-spacing:-.02em;font-weight:800}h1 span{font-size:18px;color:var(--muted);font-weight:600}
.meta{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:6px 20px;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px 16px}
.verify{display:flex;gap:12px;align-items:flex-start;margin:16px 0;padding:12px 14px;border-radius:12px;border:2px solid}
.verify.ok{border-color:var(--green);background:#eaf7ee}.verify.bad{border-color:var(--red);background:#fdecea}
.vicon{font-size:26px;font-weight:800;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;color:#fff;flex:none}
.ok .vicon{background:var(--green)}.bad .vicon{background:var(--red)}
.hash{font-size:12px;color:var(--muted);word-break:break-all;margin-top:4px}
.totals{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:16px 0}
.totals div{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 14px;display:flex;flex-direction:column;gap:4px}
.totals span{font-size:13px;color:var(--muted);line-height:1.25;font-weight:600}.totals b{font-size:24px;font-weight:800;letter-spacing:-.01em;font-variant-numeric:tabular-nums}
.totals .due{background:var(--accent);border-color:var(--accent);color:#fff}.totals .due span{color:#ffe8d9}
table{width:100%;border-collapse:collapse;background:var(--card);border:1px solid var(--line);border-radius:12px;overflow:hidden;font-size:14px}
th,td{padding:10px 12px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}th{background:#f6ecdd;font-size:12px;font-weight:700;letter-spacing:.03em;text-transform:uppercase}
.n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.heard{color:var(--muted);font-size:12px;margin-top:2px}
.resp{margin:16px 0;padding:12px 14px;border-radius:12px;font-weight:700}.resp small{display:block;font-weight:400;color:var(--muted)}
.resp.confirm{background:#eaf7ee;color:var(--green)}.resp.dispute{background:#fdecea;color:var(--red)}
.employer{margin-top:20px;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px}
.employer h2{margin:0 0 4px;font-size:20px}
.btns{display:flex;gap:10px;flex-wrap:wrap}
button{font:inherit;cursor:pointer;border:0;border-radius:12px;padding:12px 16px;font-weight:700}
.btns button{flex:1;min-width:140px;color:#fff;font-size:18px}.btns small{font-weight:500;opacity:.9}
.yes{background:var(--green)}.no{background:var(--red)}
textarea{width:100%;margin-top:10px;min-height:60px;border:1px solid var(--line);border-radius:10px;padding:8px;font:inherit}
.actions{margin:16px 0;text-align:center}.actions button{background:var(--ink);color:#fff}
footer{color:var(--muted);font-size:13px;margin-top:20px}footer code{word-break:break-all}
@media (max-width:600px){.totals{grid-template-columns:repeat(2,1fr)}h1{font-size:24px}th:nth-child(5),td:nth-child(5){display:none}}
@media print{.no-print{display:none!important}body{background:#fff}.wrap{max-width:none;padding:0}.totals .due{color:#000;background:#fff;border:2px solid #000}.totals .due span{color:#000}}
</style></head><body>${body}</body></html>`;
}
