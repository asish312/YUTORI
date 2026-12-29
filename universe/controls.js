const host = document.getElementById('living-universe'),
  root = host.attachShadow({ mode: 'open' });
root.append(document.getElementById('living-ui').content.cloneNode(true));
const get = (s) => root.querySelector(s),
  dialog = get('dialog'),
  space = get('#space'),
  nav = get('#worlds');
const form = get('form'),
  quick = get('#quick'),
  routes = get('#routes'),
  album = get('#album'),
  rewind = get('#rewind');
const canvas = get('#scene'),
  sky = get('#sky'),
  date = get('#date');
const anchors = [...nav.children],
  standalone = document.documentElement.dataset.runtime === 'universe';
const keys = anchors.map((a) => a.dataset.id);
const defaults = {
  yutori: 'https://yutori.hello-ishavipanda.workers.dev/',
  family: 'https://growingtogether.hello-ishavipanda.workers.dev/',
  finora: 'https://finora-living-world.hello-ishavipanda.workers.dev/'
};
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const prefix = 'yutori.living.v1.';
const here = host.dataset.current;
const preview = document.documentElement.hasAttribute('data-world-preview');
const demo =
  preview ||
  document.documentElement.dataset.runtime === 'demo' ||
  !!window.GT_DEMO_STORAGE ||
  !!window.FINORA_DEMO_STORAGE;
const publicDemo = demo && location.origin === 'https://asish312.github.io';
const demoDefaults = {
  yutori: 'https://asish312.github.io/YUTORI/?view=today',
  family: 'https://asish312.github.io/GrowingTogether/',
  finora: 'https://finora.hello-ishavipanda.workers.dev/'
};
const previewRoutes = publicDemo
  ? { yutori: '/YUTORI/?view=today', family: '/GrowingTogether/', finora: '/FINORA-Living-World/' }
  : preview
    ? { yutori: '/yutori/?view=today', family: '/family/', finora: '/finora/' }
    : demoDefaults;
const storage = () => (demo ? window.sessionStorage : window.localStorage);

const read = (key, fallback) => {
  try {
    return JSON.parse(storage().getItem(prefix + key)) ?? fallback;
  } catch {
    return fallback;
  }
};
const write = (key, value) => {
  try {
    storage().setItem(prefix + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
};
const valid = (s) => {
  try {
    const u = new URL(s);
    return /^https:\/\/[^/]/i.test(s) &&
      !/[\s\\]/.test(s) &&
      !u.username &&
      !u.password &&
      u.protocol === 'https:'
      ? u.href
      : '';
  } catch {
    return '';
  }
};
const configured = new Set();
let linked = {};
try {
  const links = JSON.parse(decodeURIComponent(host.dataset.links || '%7B%7D'));
  if (!demo && links.sky) linked = links.sky;
  if (!demo) {
    for (const k of keys) {
      const destination = valid(links[k]);
      if (destination) {
        defaults[k] = destination;
        configured.add(k);
      }
    }
  }
} catch {}
const saved = read('options', {});
let options = { ...defaults, sound: true, touch: true, still: false, flight: 60 };
for (const k of keys) options[k] = valid(saved[k]) || defaults[k];
options.still = saved.still === true;
options.sound = saved.sound !== false;
options.touch = saved.touch !== false;
options.flight = [8, 15, 30, 60].includes(Number(saved.flight)) ? Number(saved.flight) : 60;
const spaceAudio = createSpaceAudio();
function unlockAudio() {
  if (opened && options.sound) spaceAudio.unlock();
}
dialog.addEventListener('pointerdown', unlockAudio, { passive: true });
dialog.addEventListener('keydown', unlockAudio, { passive: true });
function syncSoundButtons() {
  for (const sel of ['#sound-toggle', '#sound-flight']) {
    const btn = get(sel);
    if (!btn) continue;
    btn.setAttribute('aria-pressed', String(options.sound));
    const label = options.sound ? 'Mute space sound' : 'Play space sound';
    btn.title = label;
    btn.setAttribute('aria-label', label);
    const waves = btn.querySelector('.waves');
    if (waves) waves.style.opacity = options.sound ? '1' : '0.22';
  }
}
function toggleSpaceSound() {
  options.sound = !options.sound;
  syncSoundButtons();
  spaceAudio.setEnabled(options.sound);
  const overrides = { ...options };
  for (const k of keys) if (defaults[k] === options[k]) delete overrides[k];
  write('options', overrides);
  if (options.sound) spaceAudio.chime(1);
}
for (const sel of ['#sound-toggle', '#sound-flight']) {
  const btn = get(sel);
  if (btn) btn.onclick = toggleSpaceSound;
}
syncSoundButtons();
let speed = 1, wakeTimer;
const fact = get('#fact'), resume = get('#continue');
function showFact(title, note, url, feed = false) {
  fact.querySelector('img')?.remove();
  fact.firstElementChild.textContent = (feed ? 'NASA feed · ' : 'Planet guide · ') + title;
  fact.lastElementChild.textContent = note;
  fact.href = url;
}
const placePlanets = discoveryPlanets(get('#planets'), (...details) => {
  stay();
  showFact(...details);
});
const daily = discoveries[Math.floor(Date.now()/86400000) % discoveries.length];
showFact(daily[0], daily[1], 'https://science.nasa.gov/' + daily[0].toLowerCase() + '/facts/');
let requested = false;
const query = new URLSearchParams(location.search);
// Apps Script passes the launch route through the template, not the iframe URL.
const entry = demo ? query.get('view') || (query.has('world') ? 'today' : '') : host.dataset.view || '';
let opening = {};
if(here==='yutori' && !standalone) {
  try { opening = JSON.parse(localStorage.getItem('yutori-v2-prefs')) || {}; } catch {}
}
const explicitFlight = entry === 'cinema' || entry === 'cinematic' || entry === 'light';
const portal = cinematicEntry(resume, dialog, () => still(), leave);
function stay() {
  if (resume.hidden) return;
  portal.stop();
  scene?.releaseOpening();
  if (intro < 1) skip();
  if (opened) resize();
}
// Replay uses the user's configured flight duration (default 60s) without mutating next-visit prefs.
function launch(seconds = options.flight || 60) {
  if (opened || still()) return;
  enter(true);
  portal.start(seconds);
  resize();
}
document.addEventListener('yutorireplay', (event) => {
  if (here !== 'yutori' || standalone || opened) return;
  if (still()) {
    event.preventDefault();
    return;
  }
  launch();
});
let t = 0,
  last = 0,
  w = 0,
  h = 0,
  frame = 0,
  scene = null,
  low = false,
  slow = 0,
  spin = 0,
  elapsed = 0,
  drag = null,
  hover = -1;
let opened = false,
  intro = 1,
  zen = false,
  panel = null,
  held = 0,
  flight = null,
  playing = 0,
  sound;
let revealUntil = 0;
let sizes = [],
  ui,
  current,
  token = 0;
const pan = { x: 0, y: 0 },
  pointer = { x: 0, y: 0 },
  still = () =>
    reduce.matches || options.still || document.documentElement.dataset.motion === 'false';
const now = new Date(),
  year = now.getFullYear(),
  epoch = Date.UTC(year, 0, 1);
const today = Math.floor((Date.UTC(year, now.getMonth(), now.getDate()) - epoch) / 86400000);
date.max = today;
date.value = today;
const historyKey = 'sky.' + year;
let events = read(historyKey, []);
if (!Array.isArray(events)) events = [];
events = events
  .filter(
    (e) =>
      e &&
      Number.isInteger(e.day) &&
      e.day >= 0 &&
      e.day <= today &&
      ['memory', 'habit', 'win'].includes(e.kind)
  )
  .slice(-730);
// Summary data is never written to local storage or a query string.
const imported = [];
for (const kind of ['habit', 'memory', 'win']) {
  for (const iso of new Set(Array.isArray(linked[kind]) ? linked[kind] : [])) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) continue;
    const day = (Date.parse(iso + 'T00:00:00Z') - epoch) / 86400000;
    if (Number.isInteger(day) && day >= 0 && day <= today &&
        new Date(epoch + day * 86400000).toISOString().slice(0, 10) === iso)
      imported.push({ kind, day });
  }
}
// Fictional session data makes Replay explorable on the review site alone.
if (preview) {
  for (const [i, kind] of [
    'memory',
    'habit',
    'habit',
    'memory',
    'win',
    'memory',
    'habit',
    'memory',
    'habit',
    'memory'
  ].entries()) {
    imported.push({ kind, day: Math.floor(((i + 1) * today) / 11) });
  }
}
let history, all, recordedDays;
const earlier = get('#earlier'), later = get('#later'), replay = get('#play');
const position = day => ((day / Math.max(1, today)) * 308 + 6).toFixed(1);
const isoDay = day => new Date(epoch + day * 86400000).toISOString().slice(0, 10);
// One mark per lane and date. Synced dates are evidence of activity, not record counts.
function indexDays() {
  const lanes = { habit: [7, '#f6c473'], memory: [13, '#8de0ff'], win: [19, '#ffe699'] };
  const unique = new Map();
  for (const event of [...imported, ...events]) unique.set(event.kind + event.day, event);
  all = [...unique.values()].sort((a,b) => a.day - b.day);
  recordedDays = [...new Set(all.map(event => event.day))];
  const dots = all.map(({day,kind}) => {
    const [y, color] = lanes[kind];
    return '<circle cx="' + position(day) + '" cy="' + y + '" r="2.2" fill="' + color + '"/>';
  });
  get('#timeline').innerHTML =
    '<path d="M6 7H314M6 13H314M6 19H314" stroke="#ffffff20"/>' + dots.join('') +
    '<path id="cursor" d="M0 2V24" stroke="#ffe4a7" stroke-width="1.4"/>';
}
indexDays();
function stopReplay() {
  playing = 0;
  replay.textContent = still() ? 'Today' : 'Replay';
}
function jump(day) {
  stopReplay();
  date.value = day;
  selectDay();
}
function selectDay() {
  const day = Number(date.value);
  const items = all.filter(e => e.day <= day);
  const stars = items.filter((e) => e.kind === 'memory');
  const habits = items.filter((e) => e.kind === 'habit').length;
  const wins = items.filter((e) => e.kind === 'win').length;
  history = {
    date: epoch + day * 86400000 + 43200000,
    points: stars.map((e, i) => e.day * 7 + i),
    habit: Math.min(1, habits / 7),
    win: wins > 0 ? 1 : 0,
    activity: ['habit', 'memory', 'win'].map((kind) =>
      Math.min(1, items.filter((e) => e.kind === kind && day - e.day < 30).length / 5)
    )
  };
  const formatted = new Date(epoch + 86400000 * day).toLocaleDateString(undefined, {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
  const kinds = items.filter(e => e.day === day).map(e => e.kind);
  const detail = kinds.length ? kinds.join(' · ') : 'No marks';
  const label = formatted + ' · ' + detail;
  date.setAttribute('aria-valuetext', label);
  get('#day').textContent = label;
  get('#summary').textContent = 'Days through this date · Habit ' + habits +
    ' · Memory ' + stars.length + ' · Win ' + wins;
  get('#cursor').setAttribute('transform', 'translate(' + position(day) + ' 0)');
  const previous = recordedDays.findLast(d => d < day);
  const next = recordedDays.find(d => d > day);
  earlier.disabled = previous === undefined;
  later.disabled = next === undefined;
  earlier.onclick = () => jump(previous);
  later.onclick = () => jump(next);
  replay.disabled = still() ? day === today : !recordedDays.length || !today;
  get('#day').setAttribute('aria-live', playing ? 'off' : 'polite');
  for (const kind of ['memory','habit','win']) {
    const mark = get(kind === 'memory' ? '#star' : '#' + kind);
    mark.disabled = kinds.includes(kind) || events.length >= 730;
    mark.title = kinds.includes(kind) ? 'Already marked on this date' : 'Mark ' + kind + ' here';
  }
  get('#undo').disabled = !events.length;
  refresh();
}
function record(kind) {
  stopReplay();
  revealUntil = t + 4;
  if (kind === 'undo') events.pop();
  else if (events.length < 730) events.push({ day: Number(date.value), kind });
  else return;
  indexDays();
  const persistent = write(historyKey, events) && !demo;
  get('#privacy').textContent = persistent
    ? 'Only dates and types are saved in this browser. Undo removes the last entry.'
    : 'Manual changes are kept for this session.';
  selectDay();
  chime(kind === 'win' ? 2 : 1);
}
get('#privacy').textContent = preview
  ? 'Fictional examples. Add your own moments for this tab.'
  : imported.length
    ? 'Includes synced dates. Undo removes only manual entries.'
    : demo
      ? 'Session only. No app records are read.'
      : 'Add a moment on the selected date. Only dates and types are saved in this browser.';
get('#star').onclick = () => record('memory');
get('#habit').onclick = () => record('habit');
get('#win').onclick = () => record('win');
get('#undo').onclick = () => record('undo');
date.oninput = () => jump(Number(date.value));
replay.onclick = () => {
  if (still()) return jump(today);
  if (playing) return jump(Number(date.value));
  playing = performance.now();
  replay.textContent = 'Pause';
  date.value = recordedDays[0];
  selectDay();
};
function chime(i) {
  if (options.touch && navigator.vibrate) navigator.vibrate(13);
  if (!options.sound) return;
  spaceAudio.chime(i);
}
function resize() {
  w = dialog.clientWidth;
  h = dialog.clientHeight;
  if (!w || !h) return;
  sizes = anchors.map((a) => a.lastElementChild.offsetWidth);
  const measure = (el) => {
    const { x, y, width, height } = el.getBoundingClientRect();
    return { x: x + width / 2, y: y + height / 2, w: width, h: height };
  };
  ui = { footer: measure(get('footer')), header: measure(get('header')), extras: [measure(fact)] };
  if (!resume.hidden) ui.extras.push(measure(resume));
  scene?.size(w, h, low);
}
function refresh() {
  if (opened && !frame && !document.hidden) frame = requestAnimationFrame(render);
}
function skip() {
  intro = 1;
  space.style.opacity = '1';
  nav.style.opacity = '1';

  get('#eclipse').style.opacity = '0';
  dialog.setAttribute('data-ready', '');
  refresh();
}
const stardust=starStream(get('#stardust'));
const atlasHost=get('#atlas');
let resumeAtlas;
function returnToOrbit(){
 atlasHost.hidden=true;
 spaceAudio.setMood('orbit');
 for(const child of dialog.children)if(child!==atlasHost)child.inert=false;
 get('#explore').focus({preventScroll:true});
 last=0;refresh();
}
get('#explore').onclick=()=>{
 stay();
 spaceAudio.setMood('solar');
 atlasHost.hidden=false;
 for(const child of dialog.children)if(child!==atlasHost)child.inert=true;
 resumeAtlas ||= mountAtlas(atlasHost,returnToOrbit);
 resumeAtlas();
};
function render(ms) {
  frame = 0;
  if (!opened || document.hidden || !atlasHost.hidden) return;
  // Wait calmly on the unified obsidian-midnight sky until ALL textures are decoded.
  // NEVER draw a fake gradient Sun first and swap it to a textured Sun 200ms later!
  if (!scene) {
    space.style.opacity = '0';
    sky.style.opacity = '0';
    get('#eclipse').style.opacity = '0';
    return;
  }
  const touring = portal.diving();
  const gap = last ? ms - last : 0;
  if (gap > 0 && gap < (low ? 30 : 14) && !still()) {
    refresh();
    return;
  }
  last = ms;
  const dt = portal.paused() ? 0 : Math.min(0.12, gap / 1000),
    quiet = still();
  if (!quiet && gap > 43 && !panel) slow += gap > 115 ? 5 : 1;
  else slow = Math.max(0, slow - 1);
  if (!low && slow > 12) {
    low = true;
    resize();
  }
  if (!quiet) {
    t += dt;
    if (!drag && ms > held && !flight && !panel) {
      speed += ((hover < 0 ? 1 : 0.08) - speed) * (1 - Math.exp(-dt * 5));
      elapsed += dt * speed;
    }
    const drift = portal.diving() ? 0 : 1;
    pan.x += (pointer.x * drift - pan.x) * dt * 1.65;
    pan.y += (pointer.y * drift - pan.y) * dt * 1.65;
  }
  if (playing) {
    const f = clamp((ms - playing) / 9000);
    const day = Math.round(recordedDays[0] + (today - recordedDays[0]) * f);
    if (f === 1 || quiet) jump(quiet ? Number(date.value) : today);
    else if (day !== Number(date.value)) {
      date.value = day;
      selectDay();
    }
  }
  // Clamp flight clock identically to simulation dt so texture decode or a brief
  // frame stall NEVER skips seconds of the opening eclipse!
  if (portal.advance(dt)) return;
  if (intro < 1) intro = touring && !quiet ? portal.progress() : 1;
  dialog.toggleAttribute('data-ready', intro >= 0.9);
  nav.style.opacity = '1';
  // One single unbroken obsidian-midnight fade-in from decode to frame 1 (zero two-frame swap!).
  if (!flight) space.style.opacity = touring ? String(ease(t / 1.1)) : '1';
  sky.style.opacity = touring ? String(ease(t / 2.2)) : '1';
  if (!touring) sky.style.transform = 'translate(' + pan.x * 6 + 'px,' + pan.y * 5 + 'px) scale(1.04)';
  if (!flight && !touring) {
    space.style.transformOrigin = '50% 50%';
    const scale = quiet ? 1 : 1 + 0.005 * (1 + sin(t * 0.24));
    space.style.transform = 'translate(' + pan.x * 7 + 'px,' + pan.y * 6 + 'px) scale(' + scale + ')';
  }
  const clock = new Date();
  const hour = clock.getHours() + clock.getMinutes() / 60;
  const noon = 0.5 - 0.5 * cos((TAU * hour) / 24);
  // Subtle brightness modulation only — never hue-rotate the Milky Way green/magenta.
  sky.style.filter = 'brightness(' + (0.78 + 0.24 * noon) + ')';
  sky.style.background = '#02050d';
  if (!touring) spaceAudio.setMood('orbit');
  canvas.style.opacity = '1';
  get('#light').style.opacity = '1';
  const angles = phases(elapsed, spin, h > w * 1.08);
  current = layout(w, h, ...angles, ui.footer.y - ui.footer.h / 2);
  const points = current.bodies;
  const needLabels = !touring || hover >= 0 || nav.contains(root.activeElement);
  const labels = needLabels ? captions(w, h, points, sizes, current.moon, ui) : [];
  const reveal = !zen && !panel && !flight && !portal.diving();
  // Keep the Sun and skip control available throughout. Invisible planets
  // must not intercept taps or keyboard focus during the close-up.
  const planets = get('#planets');
  planets.style.opacity = ease((intro - 0.73) / 0.27);
  planets.inert = zen || !!panel || intro < 0.82;
  anchors[1].inert = intro < 0.53;
  anchors[2].inert = intro < 0.69;
  get('#moon').inert = zen || !!panel || intro < 0.74;
  if (!portal.coversMap()) current.satellites = placePlanets(w,h,current,labels,spin,elapsed);
  current.hideEarth = touring && portal.suppressEarth();
  if (touring) {
    if (portal.compose(current, w, h, low, intro, hour)) {
      if (!portal.paused()) refresh();
      return;
    }
  }
  else if (!quiet) stardust(ms, w, h, points[0], portal.progress(), low);
  current.labels = [];

  current.touring = touring;
  current.motion = quiet ? 0 : 1;
  current.phases = angles;
  const moonButton = get('#moon');
  moonButton.style.left = current.moon.x + 'px';
  moonButton.style.top = current.moon.y + 'px';
  moonButton.style.opacity = nav.style.opacity;
  history.reveal =
    panel === album ||
    hover === 1 ||
    (!quiet && t < revealUntil) ||
    (pointer.x < -0.05 && pointer.y > 0.11 && pointer.y < 0.43);
  history.phase = moonPhase(
    panel === album ? history.date : Math.floor(Date.now() / 60000) * 60000
  );
  for (let i = 0; i < 3; i++) {
    const { x, y, r } = points[i],
      a = anchors[i],
      b = labels[i],
      hit = Math.max(44, r * 2);
    a.style.left = x + 'px';
    a.style.top = y + 'px';
    a.style.width = a.style.height = hit + 'px';
    const lit = !zen && !panel && !flight && (reveal || hover === i || a.matches(':focus-visible'));
    a.toggleAttribute('data-lit', lit);
    if (lit) current.labels.push({ ...b, index: i });
    if (!b) continue;
    const label = a.lastElementChild;
    label.style.left = b.x - x + hit / 2 + 'px';
    label.style.top = b.y - y + hit / 2 + 'px';
  }
  scene.paint(current, t, intro, low, hour, hover, pan, history);
  const eclipse = get('#eclipse');
  eclipse.style.opacity = intro < 0.42 ? '1' : '0';
  if (intro < 0.42) revealSun(eclipse, w, h, intro, current, scene.earthshine());
  if (flight) {
    const f = ease((ms - flight.start) / 790),
      p = points[flight.index];
    space.style.transformOrigin = p.x + 'px ' + p.y + 'px';
    const x = (w / 2 - p.x) * f, y = (h / 2 - p.y) * f;
    space.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + Math.pow(7, f) + ')';
    space.style.opacity = 1 - ease((f - 0.72) / 0.28);
    if (f >= 1) {
      const url = flight.url;
      arrive(url);
      return;
    }
  }
  if (portal.paused()) return;
  if ((!quiet && !panel) || playing || flight) refresh();
  else if (quiet && !panel) {
    clearTimeout(wakeTimer);
    wakeTimer = setTimeout(refresh, 60000);
  }
}
function arrive(url) {
  if (!url) {
    leave();
    return;
  }
  // Keep the modal covering the dashboard until the browser switches pages.
  flight = null;
  location.assign(url);
}
window.addEventListener('pageshow', (event) => {
  if (event.persisted && opened) {
    flight = null;
    skip();
  }
});
function show(next) {
  if (flight) return;
  stopReplay();
  if (next === album) {
    const threads = get('#threads');
    const local = here === 'family' && !standalone;
    const link = local ? '' : worldDestination('family', 'threads');
    threads.hidden = local ? !host.hasAttribute('data-threads') : !link;
    threads.href = link || '#';
    threads.target = local ? '_self' : anchors[keys.indexOf('family')].target;
    threads.textContent = local ? 'Life Threads' : 'Life Threads ↗︎';
    threads.onclick = local ? e => {
      e.preventDefault();
      show(null);
      leave();
      document.dispatchEvent(new Event('openthreads'));
    } : null;
    selectDay();
  }
  if (panel === album && next !== album) {
    date.value = today;
    selectDay();
  }
  panel = next;
  for (const p of [routes, form, album]) p.hidden = next !== p;
  nav.inert = !!next;
  get('#planets').inert = !!next;
  fact.hidden = !!next;
  get('#moon').inert = !!next;
  quick.setAttribute('aria-expanded', String(next === routes));
  rewind.setAttribute('aria-expanded', String(next === album));

  if (next === form) {
    for (const k of keys) form.elements[k].value = options[k];
    for (const k of ['still', 'touch', 'sound']) form.elements[k].checked = options[k];
    if (form.elements.flight) form.elements.flight.value = String(options.flight || 60);
    get('#status').textContent = demo ? 'Changes apply to this session.' : '';
  }
  if (next) next.querySelector('a,input,button')?.focus({ preventScroll: true });
  refresh();
}
function setZen(value) {
  show(null);
  zen = value;
  for (const el of [get('header'), get('footer'), nav, get('#moon'), fact])
    el.style.visibility = value ? 'hidden' : '';
  get('#planets').inert = value;
  if (value) dialog.focus({ preventScroll: true });
  refresh();
}
function leave() {
  if(!atlasHost.hidden)returnToOrbit();
  flight = null;
  opened = false;
  clearTimeout(wakeTimer);
  stay();
  spaceAudio.setEnabled(false);
  token++;
  cancelAnimationFrame(frame);
  frame = 0;
  drag = null;
  hover = -1;
  dialog.close();
  revealToday();
}
function revealToday() {
  if (!document.documentElement.hasAttribute('data-universe-open')) return;
  document.documentElement.removeAttribute('data-universe-open');
  document.dispatchEvent(new Event('universechange'));
}
function choose(i, event) {
  if (flight) {
    event.preventDefault();
    return;
  }
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  chime(i);
  const currentWorld = keys[i] === here && !standalone;
  const url = currentWorld ? '' : anchors[i].getAttribute('href');
  // Stop any running intro countdown before navigating to another world.
  if (!currentWorld) stay();
  // Apps Script embeds the app in a sandbox. Use the original trusted
  // anchor activation for top-level navigation while it still has a gesture.
  if (url && anchors[i].target === '_top') return;
  event.preventDefault();
  show(null);
  if (currentWorld && i === 0) return leave();
  if (still()) {
    arrive(url);
    return;
  }
  flight = { index: i, url, start: performance.now() };
  refresh();
}
// Only navigation intent crosses origins. Never send a selected day, record or pulse.
// Private shortcuts must have an explicit destination, even when Galaxy offers public demos.
function worldDestination(key, intent) {
  const allowed = {family: ['threads', 'memories', 'care'], finora: ['review'], yutori: ['today']};
  if (!keys.includes(key) || !allowed[key].includes(intent)) return '';
  if (!demo && !standalone && !configured.has(key) && options[key] === defaults[key]) return '';
  const target = anchors[keys.indexOf(key)];
  const url = new URL(target.href);
  url.searchParams.set(key === 'yutori' ? 'view' : 'intent', intent);
  return url.href;
}
host.worldDestination = worldDestination;

function updateLinks() {
  for (const [i, a] of anchors.entries()) {
    const alt = routes.children[i];
    for (const item of [a, alt]) {
      const key = keys[i];
      if (key === here && !standalone) item.setAttribute('aria-current', 'page');
      item.href =
        (preview || demo) && options[key] === defaults[key]
          ? previewRoutes[key]
          : options[key];
      if (key === 'yutori' && (key !== here || standalone)) {
        const dest = new URL(item.href, location.href);
        if (!dest.searchParams.has('view')) dest.searchParams.set('view', 'today');
        item.href = dest.href;
      }
      item.target = !demo && !standalone && window.top !== window.self ? '_top' : '_self';
      item.rel = 'noopener noreferrer';
      item.onclick = (e) => choose(i, e);
    }
  }
}
for (const [i, a] of anchors.entries()) {
  const alt = document.createElement('a');
  alt.textContent = a.textContent;
  routes.append(alt);
  const detail = document.createElement('small');
  detail.setAttribute('aria-hidden', 'true');
  detail.textContent = ['Personal growth', 'Family life', 'Financial life'][i];
  a.lastElementChild.append(detail);
  // The worlds begin stacked at the origin before layout. Only real pointer motion reveals a label.
  a.onpointermove = (e) => {
    if (e.pointerType !== 'touch' && hover !== i) {
      hover = i;
      held = 0;
      refresh();
    }
  };
  a.onpointerleave = () => {
    hover = -1;
    refresh();
  };
  a.onfocus = () => {
    hover = i;
    if (a.matches(':focus-visible')) held = Infinity;
    refresh();
  };
  a.onblur = () => {
    held = 0;
    hover = -1;
    refresh();
  };
}
updateLinks();
get('#settings').onclick = () => show(panel === form ? null : form);
get('#cancel').onclick = () => show(null);
get('#reset').onclick = () => {
  for (const k of keys) form.elements[k].value = defaults[k];
  if (form.elements.flight) form.elements.flight.value = '60';
};
form.onsubmit = (e) => {
  e.preventDefault();
  const values = {};
  for (const k of keys) {
    const field = form.elements[k];
    values[k] = valid(field.value.trim());
    if (!values[k]) {
      field.focus();
      get('#status').textContent = 'Use HTTPS addresses without credentials.';
      return;
    }
  }
  for (const k of ['still', 'touch', 'sound']) values[k] = form.elements[k].checked;
  const chosenFlight = Number(form.elements.flight?.value);
  values.flight = [8, 15, 30, 60].includes(chosenFlight) ? chosenFlight : 60;
  options = values;
  syncSoundButtons();
  spaceAudio.setEnabled(options.sound);
  updateLinks();
  host.dispatchEvent(new Event('worldlinkschange'));
  chime(1);
  const overrides = { ...options };
  for (const k of keys) if (defaults[k] === options[k]) delete overrides[k];
  if (!write('options', overrides)) {
    get('#status').textContent = 'Storage unavailable. Changes apply only to this session.';
    return;
  }
  show(null);
};
get('#close').hidden = standalone;
get('#close').onclick = () => {
  show(null);
  leave();
};
get('#open-day').hidden = here !== 'yutori' || standalone;
get('#open-day').onclick = () => {
  const day = isoDay(Number(date.value));
  show(null);
  leave();
  document.dispatchEvent(new CustomEvent('rewindday', { detail: day }));
};
get('#zen').onclick = () => setZen(true);
quick.onclick = () => { stay(); show(panel === routes ? null : routes); };
get('#moon').onclick = rewind.onclick = () => { stay(); show(panel === album ? null : album); };
dialog.oncancel = (e) => {
  e.preventDefault();
  if (!atlasHost.hidden) returnToOrbit();
  else if (zen) setZen(false);
  else if (panel) show(null);
  else if (!standalone) leave();
};
dialog.addEventListener('keydown', (e) => {
  e.stopPropagation();
  if (zen) {
    e.preventDefault();
    setZen(false);
  }
});
let consume = false;
dialog.addEventListener(
  'pointerdown',
  (e) => {
    consume = zen || Boolean(panel && space.contains(e.target));
    if (consume) {
      skip();
      if (zen) setZen(false);
      else if (panel) show(null);
      e.preventDefault();
      e.stopPropagation();
    }
  },
  true
);
dialog.addEventListener(
  'click',
  (e) => {
    if (consume && e.detail) {
      consume = false;
      e.stopPropagation();
      e.preventDefault();
    }
  },
  true
);
space.onpointerdown = (e) => {
  if (e.target !== space || flight) return;

  drag = { x: e.clientX, y: e.clientY, spin };
  space.setPointerCapture(e.pointerId);
};
space.onpointermove = (e) => {
  pointer.x = e.clientX / w - 0.5;
  pointer.y = e.clientY / h - 0.5;
  if (drag) {
    spin = drag.spin + ((e.clientX - drag.x) * 4) / w + ((e.clientY - drag.y) * 2) / h;
    refresh();
  }
};
space.onpointerup = space.onpointercancel = () => {
  drag = null;
};
window.addEventListener('resize', () => {
  if (opened) {
    resize();
    refresh();
  }
});
document.addEventListener('visibilitychange', () => {
  last = 0;
  spaceAudio.pause(document.hidden || portal.paused());
  refresh();
});
reduce.addEventListener('change', () => {
  if (panel === album) jump(Number(date.value));
  else refresh();
});
// An old deployment or an unavailable script bridge must not block the local sky.
function requestFact() {
  try {
    if (!requested && here === 'yutori' && !demo && !standalone && window.google?.script?.run?.getAstronomyFact) {
      requested = true;
      const link = fact.href;
      google.script.run.withFailureHandler(() => {}).withSuccessHandler(item => {
        if (item && link === fact.href) {
          showFact(item.title, item.note, item.url, true);
          if(item.image){
            const picture = new Image();
            picture.alt='';picture.referrerPolicy='no-referrer';
            picture.onload=()=>{if(fact.href===item.url)fact.prepend(picture)};
            picture.src=item.image;
          }
        }
      }).getAstronomyFact();
    }
  } catch {
    // The offline planet guide is already populated.
  }
}
async function enter(openingShot = false) {
  if (opened) return;
  const id = ++token;
  opened = true;
  last = 0;
  held = 0;
  spin = 0;
  elapsed = 0;
  speed = 1;
  pan.x = pan.y = pointer.x = pointer.y = 0;
  intro = openingShot === true && !still() ? 0 : 1;
  document.documentElement.removeAttribute('data-skip-opening');
  dialog.removeAttribute('data-ready');
  space.style.transformOrigin = '50% 50%';
  space.style.transform = 'translate(0px,0px) scale(1)';
  space.style.opacity = '0';
  nav.style.opacity = 0;
  document.documentElement.setAttribute('data-universe-open', '');
  document.dispatchEvent(new Event('universechange'));
  dialog.showModal();
  dialog.focus({ preventScroll: true });
  setZen(false);
  syncSoundButtons();
  if (options.sound) {
    spaceAudio.randomize();
    spaceAudio.setEnabled(true);
  }
  resize();
  selectDay();
  requestFact();
  if (!scene) {
    const art = {};
    // A stalled decoder in the Apps Script iframe must not strand the countdown.
    // Use any decoded maps already available and synthesize the missing surfaces.
    let deadline;
    const decoded = Promise.all(
      [...root.querySelectorAll('img[id^=universe-]')].map(async (image) => {
        try {
          // Do not decode the solar system on direct visits to Today or Family Sky.
          if (!image.hasAttribute('src')) {
            image.src = image.dataset.texture;
            image.removeAttribute('data-texture');
          }
          if (image.decode) await image.decode();
        } catch {
          // Some browsers reject decode() even when the bitmap is usable.
        }
        if (image.complete && image.naturalWidth) art[image.id.slice(9)] = image;
      })
    );
    try {
      await Promise.race([decoded, new Promise(resolve => { deadline = setTimeout(resolve, 3500); })]);
    } finally {
      clearTimeout(deadline);
    }
    if (!opened || id !== token) return;
    const grain = buffer(128),
      ctx = grain.getContext('2d'),
      noise = ctx.createImageData(128, 128);
    const sample = random(148);
    for (let i = 0; i < noise.data.length; i += 4) {
      const v = sample() * 255;
      noise.data.set([v, v, v, 255], i);
    }
    ctx.putImageData(noise, 0, 0);
    get('#lens').style.setProperty('--grain', 'url(' + grain.toDataURL() + ')');
    scene = universeRenderer({ ...art }, canvas, sky, get('#light'), get('#photosphere'));
    resize();
    refresh();
  }
}
document.addEventListener('universeopen', enter);
const trigger = document.querySelector('[data-worlds]');
if (trigger) {
  trigger.title = 'Return to the universe';
  trigger.setAttribute('aria-label', 'YUTORI universe home');
  const icon = document.createElementNS('http://www.w3.org/2000/svg','svg');
  icon.setAttribute('viewBox','0 0 24 24');
  icon.innerHTML = '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="9" stroke-dasharray="17 4"/><circle cx="19" cy="6" r="2" fill="currentColor"/>';
  icon.setAttribute('width', '21');
  icon.setAttribute('height', '21');
  icon.setAttribute('fill', 'none');
  icon.setAttribute('stroke', 'currentColor');
  icon.setAttribute('stroke-width', '1.55');
  trigger.replaceChildren(icon);
  if (!still() && icon.animate)
    icon.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], {
      duration: 50000,
      iterations: Infinity
    });
}
if (demo && !preview)
  get('form small').textContent =
    'Default links open the public demos. Overrides apply to this tab.';

document.addEventListener('click', (e) => {
  const target = e.target.closest?.('[data-worlds],[data-world-settings]');
  if (!target) return;
  enter();
  if (target.hasAttribute('data-world-settings')) {
    skip();
    show(form);
  }
});

if (here==='yutori' && entry==='atlas') {enter();get('#explore').click();}
else if (standalone || (here === 'yutori' && entry === 'universe')) enter();
else if (here === 'yutori' && opening.motion !== false) {
  if (explicitFlight) launch();
  // Default 60s opening, or whatever duration the user picked in settings.
  else if (!entry && host.dataset.opening !== 'off' && opening.opening !== 'skip') {
    const map = { short: 8, quick: 15, classic: 30, full: 60 };
    launch(map[opening.opening] || options.flight || 60);
  }
}
