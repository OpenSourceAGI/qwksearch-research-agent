/** Shared HTML/docs URLs for the demo Worker (shell and full entry). */

export const DOCS_HELP = "https://qwksearch.com/docs/notebooklm";
export const DOCS_ADMIN_GUIDE =
  "https://qwksearch.com/docs/notebooklm/admin-login";
export const DOCS_DEPLOY = "https://qwksearch.com/docs/notebooklm/deploy";
export const LIVE_ORIGIN = "https://notebooklm-api-demo.vtempest.workers.dev";

const STYLE = `
:root { color-scheme: light dark; --bg:#0f1419; --fg:#e7ecf1; --muted:#9aa7b5; --accent:#3b82f6; --card:#1a222c; --border:#2a3542; --ok:#22c55e; --err:#ef4444; }
@media (prefers-color-scheme: light) {
  :root { --bg:#f6f8fb; --fg:#0f172a; --muted:#475569; --card:#fff; --border:#e2e8f0; }
}
* { box-sizing: border-box; }
body { margin:0; font:16px/1.5 system-ui,sans-serif; background:var(--bg); color:var(--fg); }
main { max-width:28rem; margin:0 auto; padding:2.5rem 1.25rem 4rem; }
h1 { font-size:1.5rem; margin:0 0 .35rem; }
.lead, p, li, label, .hint { color:var(--muted); }
a { color:var(--accent); }
nav a { margin-right:1rem; }
label { display:block; font-size:.85rem; margin:0 0 .35rem; }
input { width:100%; padding:.65rem .75rem; border-radius:8px; border:1px solid var(--border); background:var(--card); color:var(--fg); margin-bottom:1rem; }
.row { display:flex; flex-wrap:wrap; gap:.5rem; margin-bottom:1rem; }
button { border:0; border-radius:8px; padding:.65rem 1rem; font-weight:600; cursor:pointer; background:var(--accent); color:#fff; }
button.secondary { background:transparent; color:var(--fg); border:1px solid var(--border); }
pre { background:var(--card); border:1px solid var(--border); border-radius:8px; padding:.75rem; overflow:auto; font-size:.8rem; white-space:pre-wrap; min-height:4rem; }
.ok { color:var(--ok); } .err { color:var(--err); }
.card { background:var(--card); border:1px solid var(--border); border-radius:12px; padding:1rem 1.25rem; margin:1rem 0; }
.hint { font-size:.85rem; margin-top:1.25rem; }
`;

export function docsPageHtml(): string {
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />
<title>NotebookLM API docs</title><style>${STYLE}</style>
</head><body><main>
<nav><a href="/">API</a><a href="/admin">Admin</a><a href="/docs">Docs</a></nav>
<h1>NotebookLM API docs</h1>
<p class="lead">Canonical Fumadocs live under QwkSearch Help Docs.</p>
<div class="card">
<p><strong><a href="${DOCS_HELP}">NotebookLM overview</a></strong></p>
<p><strong><a href="${DOCS_ADMIN_GUIDE}">Admin login guide</a></strong></p>
<p><strong><a href="${DOCS_DEPLOY}">Deploy &amp; secrets</a></strong></p>
</div>
<p>Use the <a href="/admin">admin panel</a> to run login after secrets and a full Container deploy.</p>
</main></body></html>`;
}

export function adminPageHtml(): string {
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />
<title>NotebookLM admin login</title><style>${STYLE}</style>
</head><body><main>
<nav><a href="/">API</a><a href="/admin">Admin</a><a href="/docs">Docs</a></nav>
<h1>NotebookLM admin</h1>
<p class="lead">Trigger Google login. Guide: <a href="${DOCS_ADMIN_GUIDE}">Admin login</a>.</p>
<label for="token">API token</label>
<input id="token" type="password" autocomplete="off" placeholder="Bearer API_TOKEN value" />
<label for="code">Security code (2FA, optional)</label>
<input id="code" type="text" inputmode="numeric" autocomplete="one-time-code" placeholder="123456" />
<div class="row">
<button type="button" id="login">Log in to NotebookLM</button>
<button type="button" class="secondary" id="login2fa">Submit 2FA code</button>
<button type="button" class="secondary" id="list">List notebooks</button>
</div>
<pre id="out">Ready.</pre>
<p class="hint">Email/password come from Worker secrets <code>GOOGLE_EMAIL</code> / <code>GOOGLE_PASSWORD</code> — not this form.</p>
</main>
<script>
const out = document.getElementById('out');
const tokenEl = document.getElementById('token');
const codeEl = document.getElementById('code');
async function call(body) {
  const token = tokenEl.value.trim();
  if (!token) { out.className = 'err'; out.textContent = 'Enter API token.'; return; }
  out.className = ''; out.textContent = 'Working…';
  try {
    const res = await fetch('/', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    let pretty = text;
    try { pretty = JSON.stringify(JSON.parse(text), null, 2); } catch {}
    out.className = res.ok ? 'ok' : 'err';
    out.textContent = res.status + '\\n' + pretty;
  } catch (e) {
    out.className = 'err';
    out.textContent = String(e);
  }
}
document.getElementById('login').onclick = () => call({ action: 'login' });
document.getElementById('login2fa').onclick = () => {
  const securityCode = codeEl.value.trim();
  if (!securityCode) { out.className = 'err'; out.textContent = 'Enter a 2FA code.'; return; }
  call({ action: 'login', securityCode });
};
document.getElementById('list').onclick = () => call({ action: 'list' });
</script>
</body></html>`;
}
