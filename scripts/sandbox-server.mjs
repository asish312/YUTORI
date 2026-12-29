import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const docsDir = path.join(root, 'docs');
const notesFile = path.join(root, 'sandbox-comments.json');
const port = Number(process.env.PORT || 4173);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8'
};

function readNotes() {
  try {
    return JSON.parse(fs.readFileSync(notesFile, 'utf8'));
  } catch {
    return [];
  }
}

const SANDBOX_HUD = `
<style>
  #yt-sb {
    position: fixed; left: 12px; bottom: 10px; z-index: 9999;
    display: flex; flex-wrap: nowrap; align-items: center; gap: 5px;
    max-width: calc(100vw - 24px); overflow-x: auto; scrollbar-width: none;
    padding: 5px 8px; border-radius: 999px;
    border: 1px solid rgba(255,255,255,0.18);
    background: rgba(5, 10, 22, 0.88);
    backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);
    box-shadow: 0 10px 28px rgba(0,0,0,0.55);
    font: 500 10.5px/1.1 system-ui, -apple-system, sans-serif; color: #eef4ff;
  }
  body:has(#primary-navigation:not([hidden])) #yt-sb,
  html:not([data-route="today"]) #yt-sb {
    left: 50%; transform: translateX(-50%);
    bottom: calc(94px + env(safe-area-inset-bottom));
  }
  #yt-sb[data-folded] button:not(.sb-tag){display:none}
  #yt-sb .sb-tag{position:sticky;left:0;background:#111827;}
  #yt-sb-panel:not([hidden]) {bottom:calc(166px + env(safe-area-inset-bottom));max-height:calc(100dvh - 188px)}
  html[data-universe-open] #yt-sb {display:none}
  #yt-sb::-webkit-scrollbar { display: none; }
  #yt-sb .sb-tag { font-size: 9px; letter-spacing: 0.14em; color: #f1cb86; margin-right: 2px; flex-shrink: 0; }
  #yt-sb button {
    flex-shrink: 0; white-space: nowrap; min-height: 0 !important; min-width: 0 !important;
    border: 1px solid rgba(255,255,255,0.16); background: rgba(255,255,255,0.06);
    color: #eef4ff; border-radius: 999px; padding: 5px 10px !important; font: inherit; cursor: pointer;
    line-height: 1 !important;
  }
  #yt-sb button:hover, #yt-sb button.on {
    border-color: rgba(241,203,134,0.75); background: rgba(241,203,134,0.2); color: #fff8e6;
  }
  #yt-sb-panel {
    position: fixed; left: 14px; bottom: 62px; z-index: 9999;
    width: min(350px, calc(100vw - 28px)); max-height: 55vh; overflow-y: auto;
    padding: 12px 14px; border-radius: 16px;
    border: 1px solid rgba(255,255,255,0.2); background: rgba(6, 11, 24, 0.94);
    backdrop-filter: blur(22px); color: #eef4ff;
    font: 400 12px/1.35 system-ui, -apple-system, sans-serif;
    box-shadow: 0 20px 52px rgba(0,0,0,0.7);
  }
  #yt-sb-panel[hidden] { display: none; }
  #yt-sb-panel textarea {
    width: 100%; box-sizing: border-box; min-height: 62px; margin: 8px 0;
    border-radius: 10px; border: 1px solid rgba(255,255,255,0.18);
    background: rgba(255,255,255,0.06); color: #fff; padding: 8px; font: inherit; resize: vertical;
  }
  #yt-sb-panel .sb-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
  #yt-sb-panel .sb-list { margin-top: 10px; display: grid; gap: 6px; }
  #yt-sb-panel .sb-note {
    padding: 7px 9px; border-radius: 10px; background: rgba(255,255,255,0.05);
    border-left: 2px solid #f1cb86; font-size: 11.5px;
  }
  #yt-sb-panel .sb-note small { display: block; color: rgba(206,224,248,0.65); font-size: 10px; margin-bottom: 2px; }
  #yt-sb-pin-banner {
    position: fixed; top: 82px; left: 50%; transform: translateX(-50%); z-index: 9999;
    padding: 6px 14px; border-radius: 999px; background: #f1cb86; color: #0a1020;
    font: 600 12px system-ui, sans-serif; box-shadow: 0 10px 30px rgba(0,0,0,0.4);
  }
  #yt-sb-pin-banner[hidden] { display: none; }
</style>
<div id="yt-sb-pin-banner" hidden>Click anywhere on the scene to pin your comment (Esc to cancel)</div>
<div id="yt-sb-panel" hidden>
  <div class="sb-row">
    <strong style="color:#f1cb86">Instant Feedback</strong>
    <button type="button" id="sb-copy" style="border:1px solid rgba(255,255,255,.2);background:transparent;color:#eef4ff;border-radius:999px;padding:3px 9px;cursor:pointer;font-size:11px">Copy all</button>
  </div>
  <div id="sb-pin-meta" style="color:rgba(206,224,248,.72);font-size:10.5px;margin-top:4px"></div>
  <textarea id="sb-text" placeholder="What should we change, remove, or make more cinematic?"></textarea>
  <div class="sb-row">
    <button type="button" id="sb-pin-mode" style="border:1px solid rgba(255,255,255,.2);background:transparent;color:#eef4ff;border-radius:999px;padding:5px 11px;cursor:pointer;font-size:11px">Pin spot</button>
    <div style="display:flex;gap:6px">
      <button type="button" id="sb-clear" style="border:1px solid rgba(255,255,255,.16);background:transparent;color:#cbd8ee;border-radius:999px;padding:5px 10px;cursor:pointer;font-size:11px">Close</button>
      <button type="button" id="sb-save" style="border:1px solid rgba(241,203,134,.75);background:rgba(241,203,134,.22);color:#fff6dc;border-radius:999px;padding:5px 12px;cursor:pointer;font-size:11px">Save note</button>
    </div>
  </div>
  <div class="sb-list" id="sb-list"></div>
</div>
<div id="yt-sb" role="toolbar" aria-label="YUTORI visual sandbox">
  <button class="sb-tag" aria-expanded="true">Sandbox</button>
  <button data-phase="dawn">Morning</button>
  <button data-phase="day">Daylight</button>
  <button data-phase="dusk">Twilight</button>
  <button data-phase="night">Night</button>
  <button id="sb-sky">Planet: Auto</button>
  <button id="sb-comet">Evidence Comet</button>
  <button id="sb-comment">Comment (0)</button>
</div>
<script>
(() => {
  const hud = document.getElementById('yt-sb');
  const panel = document.getElementById('yt-sb-panel');
  const banner = document.getElementById('yt-sb-pin-banner');
  const text = document.getElementById('sb-text');
  const list = document.getElementById('sb-list');
  const pinMeta = document.getElementById('sb-pin-meta');
  const commentBtn = document.getElementById('sb-comment');
  const skyBtn = document.getElementById('sb-sky');
  let overridePhase = null, pendingPin = null, pinning = false, notes = [];

  const PHASE_MAP = {
    dawn:  { daylight: 0.36, phase: 'dawn',  illumination: 0.34, label: '06:42', illustrative: true, sun: { x: 0.16, y: 0.72, up: 0.08, elevation: 4 }, moon: { x: 0.74, y: 0.24, up: 0.2, elevation: 18 } },
    day:   { daylight: 0.94, phase: 'day',   illumination: 0.58, label: '13:15', illustrative: true, sun: { x: 0.48, y: 0.24, up: 0.88, elevation: 62 }, moon: { x: 0.82, y: 0.22, up: 0.15, elevation: 14 } },
    dusk:  { daylight: 0.32, phase: 'dusk',  illumination: 0.72, label: '18:08', illustrative: true, sun: { x: 0.22, y: 0.74, up: 0.05, elevation: 2 }, moon: { x: 0.78, y: 0.22, up: 0.45, elevation: 32 } },
    night: { daylight: 0.02, phase: 'night', illumination: 0.82, label: '22:45', illustrative: true, sun: { x: 0.12, y: 0.95, up: -0.6, elevation: -32 }, moon: { x: 0.78, y: 0.20, up: 0.75, elevation: 54 } }
  };

  function pushPhase(p) {
    overridePhase = p;
    hud.querySelectorAll('[data-phase]').forEach((b) => b.classList.toggle('on', b.dataset.phase === p));
    if (p && PHASE_MAP[p]) {
      document.documentElement.dataset.phase = p;
      document.dispatchEvent(new CustomEvent('skytime', { detail: PHASE_MAP[p] }));
    }
  }
  hud.querySelectorAll('[data-phase]').forEach((b) => {
    b.onclick = () => pushPhase(b.dataset.phase);
  });
  const fold = hud.querySelector('.sb-tag');
  function foldTools(value) {
    hud.toggleAttribute('data-folded', value);
    fold.setAttribute('aria-expanded', String(!value));
    hud.scrollLeft = 0;
  }
  fold.onclick = () => foldTools(!hud.hasAttribute('data-folded'));
  foldTools(innerWidth < 700);
  let planetOn = true, planetOverride = false;
  // Apply the selected scene to clock events before any scenery or text observes them.
  document.addEventListener('skytime', e => {
    const root=document.documentElement;
    if (planetOverride) root.dataset.sky = planetOn ? 'cinematic' : 'natural';
    if (!overridePhase || e.detail === PHASE_MAP[overridePhase]) return;
    e.stopImmediatePropagation();
    queueMicrotask(() => pushPhase(overridePhase));
  },true);
  skyBtn.textContent = 'Planet: On';
  skyBtn.classList.add('on');
  skyBtn.onclick = () => {
    planetOverride=true; planetOn = !planetOn;
    document.documentElement.dataset.sky = planetOn ? 'cinematic' : 'natural';
    skyBtn.textContent = planetOn ? 'Planet: On' : 'Planet: Off';
    skyBtn.classList.toggle('on', planetOn);
  };
  document.getElementById('sb-comet').onclick = () => {
    document.documentElement.dataset.bloom = String(performance.now());
  };
  function renderNotes() {
    commentBtn.textContent = 'Comment (' + notes.length + ')';
    list.innerHTML = notes.slice().reverse().map((n) =>
      '<div class="sb-note"><small>' + (n.phase || 'auto') + ' · ' + (n.route || 'today') + (n.pin ? ' @ ' + n.pin : '') + '</small>' +
      n.text.replace(/[&<>]/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;' }[c])) + '</div>'
    ).join('');
  }
  async function loadNotes() {
    try {
      const r = await fetch('/__notes');
      if (r.ok) { notes = await r.json(); renderNotes(); }
    } catch {}
  }
  loadNotes();

  commentBtn.onclick = () => {
    panel.hidden = !panel.hidden;
    if (!panel.hidden) {
      pinMeta.textContent = 'Route: ' + (document.documentElement.dataset.route || 'today') + ' · Phase: ' + (overridePhase || document.documentElement.dataset.phase || 'auto') + (pendingPin ? ' · Pin: ' + pendingPin : '');
      text.focus();
    }
  };
  document.getElementById('sb-clear').onclick = () => { panel.hidden = true; };
  document.getElementById('sb-pin-mode').onclick = () => {
    pinning = true;
    panel.hidden = true;
    banner.hidden = false;
  };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && pinning) { pinning = false; banner.hidden = true; }
  });
  document.addEventListener('click', (e) => {
    if (!pinning || e.target.closest('#yt-sb,#yt-sb-panel')) return;
    e.preventDefault(); e.stopPropagation();
    pinning = false; banner.hidden = true;
    pendingPin = Math.round((e.clientX / innerWidth) * 100) + '%,' + Math.round((e.clientY / innerHeight) * 100) + '%';
    pinMeta.textContent = 'Route: ' + (document.documentElement.dataset.route || 'today') + ' · Phase: ' + (overridePhase || document.documentElement.dataset.phase || 'auto') + ' · Pin: ' + pendingPin;
    panel.hidden = false;
    text.focus();
  }, true);

  document.getElementById('sb-save').onclick = async () => {
    const val = text.value.trim();
    if (!val) return;
    const entry = {
      at: new Date().toISOString(),
      route: document.documentElement.dataset.route || 'today',
      phase: overridePhase || document.documentElement.dataset.phase || 'auto',
      sky: document.documentElement.dataset.sky || 'natural',
      pin: pendingPin,
      text: val
    };
    const r = await fetch('/__notes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(entry) });
    if (r.ok) { notes = await r.json(); renderNotes(); text.value = ''; pendingPin = null; }
  };
  document.getElementById('sb-copy').onclick = () => {
    const md = notes.map((n, i) => (i + 1) + '. [' + n.route + ' / ' + n.phase + (n.pin ? ' @ ' + n.pin : '') + '] ' + n.text).join('\\n');
    navigator.clipboard?.writeText(md);
    document.getElementById('sb-copy').textContent = 'Copied!';
    setTimeout(() => { document.getElementById('sb-copy').textContent = 'Copy all'; }, 1400);
  };
})();
</script>
`;

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/__notes' && req.method === 'GET') {
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(readNotes()));
    return;
  }
  if (urlPath === '/__notes' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      try {
        const entry = JSON.parse(body);
        const notes = readNotes();
        notes.push(entry);
        fs.writeFileSync(notesFile, JSON.stringify(notes, null, 2));
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(notes));
      } catch {
        res.writeHead(400);
        res.end('Bad JSON');
      }
    });
    return;
  }
  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const full = path.resolve(docsDir, rel);
  if (!full.startsWith(docsDir) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  if (rel === 'index.html') {
    const html = fs.readFileSync(full, 'utf8').replace('</body>', SANDBOX_HUD + '</body>');
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    res.end(html);
    return;
  }
  const ext = path.extname(full);
  res.writeHead(200, { 'content-type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(full).pipe(res);
});

server.listen(port, '127.0.0.1', () => {
  console.log('YUTORI Visual Sandbox running at http://127.0.0.1:' + port + '/?view=today');
});
