/** The `/dev` HTML page: buttons per channel, mailbox with clickable links, clock and reset. */
export const DEV_PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mock server dev tools</title>
<style>
  body { font: 14px/1.4 system-ui, sans-serif; margin: 1.5rem; background: #111; color: #eee; }
  h1 { font-size: 1.2rem; } h2 { font-size: 1rem; margin-top: 1.6rem; }
  table { border-collapse: collapse; width: 100%; max-width: 60rem; }
  td, th { border-bottom: 1px solid #333; padding: .3rem .5rem; text-align: left; vertical-align: top; }
  button { margin-right: .3rem; cursor: pointer; }
  a { color: #8ab4ff; word-break: break-all; }
  code { color: #bbb; word-break: break-all; }
  #msg { color: #8f8; min-height: 1.2em; }
</style>
</head>
<body>
<h1>Mock server dev tools</h1>
<p id="msg"></p>
<h2>Clock</h2>
<p>
  <button data-adv="60">+1 min</button>
  <button data-adv="3600">+1 h</button>
  <button data-adv="90000">+25 h</button>
  <button id="reset">Reset to seed</button>
</p>
<h2>Channels</h2>
<table><thead><tr><th>Handle</th><th>Status</th><th>Viewers</th><th>Set state</th></tr></thead><tbody id="channels"></tbody></table>
<h2>Replays</h2>
<table><thead><tr><th>Id</th><th>Handle</th><th>State</th><th>Set state</th></tr></thead><tbody id="replays"></tbody></table>
<h2>Mailbox</h2>
<table><thead><tr><th>Sent</th><th>To</th><th>Kind</th><th>Link</th></tr></thead><tbody id="mailbox"></tbody></table>
<script>
const msg = document.getElementById('msg');
async function call(path, body) {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  });
  const data = await res.json();
  msg.textContent = res.ok ? 'OK ' + path : 'Error ' + res.status + ': ' + (data.detail || '');
  await refresh();
}
function cell(tr, text) { const td = document.createElement('td'); td.textContent = text; tr.appendChild(td); return td; }
async function refresh() {
  const channels = await (await fetch('/dev/channels')).json();
  const tbody = document.getElementById('channels');
  tbody.replaceChildren();
  for (const ch of channels) {
    const tr = document.createElement('tr');
    cell(tr, '@' + ch.handle); cell(tr, ch.status); cell(tr, String(ch.viewer_count));
    const td = cell(tr, '');
    for (const state of ['live', 'reconnecting', 'offline']) {
      const b = document.createElement('button');
      b.textContent = state;
      b.disabled = ch.status === 'preparing' || ch.status === 'disabled';
      b.onclick = () => call('/dev/channels/' + encodeURIComponent(ch.handle) + '/state', { state });
      td.appendChild(b);
    }
    tbody.appendChild(tr);
  }
  const replays = await (await fetch('/dev/replays')).json();
  const rbody = document.getElementById('replays');
  rbody.replaceChildren();
  for (const r of replays) {
    const tr = document.createElement('tr');
    cell(tr, r.id); cell(tr, '@' + r.handle); cell(tr, r.state);
    const td = cell(tr, '');
    for (const state of ['ready', 'failed']) {
      const b = document.createElement('button');
      b.textContent = state;
      b.onclick = () => call('/dev/replays/' + encodeURIComponent(r.id) + '/state', { state });
      td.appendChild(b);
    }
    rbody.appendChild(tr);
  }
  const mails = await (await fetch('/dev/mailbox')).json();
  const mbody = document.getElementById('mailbox');
  mbody.replaceChildren();
  for (const m of mails.slice().reverse()) {
    const tr = document.createElement('tr');
    cell(tr, m.sent_at); cell(tr, m.to); cell(tr, m.kind);
    const td = cell(tr, '');
    const a = document.createElement('a');
    a.href = m.link; a.textContent = m.link; a.target = '_blank'; a.rel = 'noopener';
    td.appendChild(a);
    mbody.appendChild(tr);
  }
}
for (const b of document.querySelectorAll('[data-adv]')) {
  b.onclick = () => call('/dev/clock', { advance_secs: Number(b.dataset.adv) });
}
document.getElementById('reset').onclick = () => call('/dev/reset');
refresh();
setInterval(refresh, 3000);
</script>
</body>
</html>
`;
