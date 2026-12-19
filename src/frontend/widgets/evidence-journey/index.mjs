import { flight } from '../../shared/flight/index.mjs';
import { gardenHome } from './garden.mjs';
import { grade, branches, air, bud, firefly, valleyLight } from './grove.mjs';
import { visions } from './vision.mjs';
import { giant } from './giant.mjs';
import { el, button, glyph } from '../../shared/ui/index.mjs';
import { formatDay, formatValue, applicable } from '../../shared/presentation/index.mjs';

/** @typedef {{label:string,detail:string,observed:boolean,weight:number,energy?:number,hue:number}} Moment */
/** @typedef {import('../../../contracts/api.mjs').Snapshot} Snapshot */
/** @typedef {import('../../../contracts/api.mjs').Output<'observatory.get'>} Series */

/** Stable domain color, independent of activity order. @param {string} name */
export function domainHue(name) {
  let hash = 0;
  for (const char of name.toLowerCase()) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) | 0;
  return (hash >>> 0) % 360;
}

/** @param {Snapshot} snapshot */
function dayActivities(snapshot) {
  return snapshot.activities.filter(
    (a) => !snapshot.day || a.count > 0 || applicable(a, snapshot.day)
  );
}

/** @param {Snapshot} snapshot */
export function domainMoments(snapshot) {
  /** @type {Map<string, {total:number,observed:number,energy:number}>} */
  const groups = new Map();
  for (const activity of dayActivities(snapshot)) {
    const name = activity.dimension.trim() || 'Observations';
    const group = groups.get(name) || { total: 0, observed: 0, energy: 0 };
    group.total++;
    const { value, target } = activity;
    if (activity.count > 0 && value !== null && value !== 'MISSED_CONFIRMED' && value !== '') {
      group.energy +=
        typeof value === 'number' && target !== null && target > 0
          ? Math.max(0, Math.min(1, value / target))
          : 1;
    }
    if (activity.count > 0 && activity.value !== null) group.observed++;
    groups.set(name, group);
  }
  return Array.from(groups, ([label, group]) => ({
    label,
    detail: group.observed + ' of ' + group.total + ' configured activities recorded',
    observed: group.observed > 0,
    weight: group.observed / group.total,
    energy: group.energy / group.total,
    hue: domainHue(label)
  })).sort((a, b) => a.label.localeCompare(b.label));
}

/** @param {Series} series @param {string} domain */
export function historyMoments(series, domain) {
  return series.points.map((point) => ({
    label: formatDay(point.date, { month: 'short', day: 'numeric', year: 'numeric' }),
    detail:
      point.value === null
        ? 'Not recorded'
        : formatValue(point.value, series.unit) +
          ' · ' +
          point.count +
          (point.count === 1 ? ' record' : ' records'),
    observed: point.value !== null,
    weight: point.value === null ? 0 : Math.min(1, Math.log2(1 + point.count) / 4),
    hue: domainHue(domain)
  }));
}

/** @param {number} progress @param {number} length */
export function momentIndex(progress, length) {
  return Math.max(0, Math.min(length - 1, Math.round(progress * (length - 1))));
}

/** @param {number} seed */
function noise(seed) {
  const n = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/** @param {number} hue @param {number} alpha @param {number} [light] */
function tint(hue, alpha, light = 68) {
  return 'hsla(' + hue + ', 68%, ' + light + '%, ' + alpha + ')';
}

/**
 * A bounded, read-only optical field. Its background filaments are decorative;
 * the foreground knots are the only data marks. All controls are ordinary DOM.
 * @param {HTMLCanvasElement} canvas @param {Moment[]} moments @param {()=>number} selection
 * @param {boolean} historical
 */
function renderField(canvas, moments, selection, historical) {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0,
    visible = false,
    disposed = false,
    last = 0,
    camera = selection(),
    palette = moments[selection()]?.hue ?? 197,
    pointerGlow = 0,
    pointerX = 0,
    pointerY = 0,
    width = 1,
    height = 1;
  const count = Math.max(1, moments.length);
  const particles = Array.from({ length: 1600 }, (_, i) => ({
    u: noise(i * 7 + 1),
    v: (noise(i * 7 + 2) + noise(i * 7 + 6) - 1) * 0.68,
    size: 0.3 + noise(i * 7 + 3) * 1.25,
    phase: noise(i * 7 + 4) * Math.PI * 2,
    alpha: 0.22 + noise(i * 7 + 5) * 0.65
  }));
  const motion = () => !media.matches && document.documentElement.dataset.motion !== 'false';

  /** @param {number} time */
  function paint(time) {
    if (!ctx || disposed) return;
    const active = moments[selection()];
    const moving = motion();
    const dateFraction = selection() / Math.max(1, count - 1);
    const shift = historical ? 100 * (dateFraction - 0.5) : 0;
    const targetHue = ((active?.hue ?? 197) + shift + 360) % 360;
    const hueDelta = ((targetHue - palette + 540) % 360) - 180;
    palette = (palette + hueDelta * (moving ? 0.07 : 1) + 360) % 360;
    const hue = palette;
    const t = moving ? time * 0.00013 : 0;
    camera += (selection() - camera) * (moving ? 0.085 : 1);
    const focus = !historical || count === 1 ? 0.5 : camera / (count - 1);
    const zoom = historical ? 1.08 + focus * 0.85 : 0.7;
    // Map both endpoints to the visible edges while zooming around the selected day.
    const lens = zoom * 0.9;
    const left = Math.atan(focus * lens),
      span = left + Math.atan((1 - focus) * lens);
    const cx = width * 0.5;
    const cy = height * 0.51;
    ctx.fillStyle = '#020411';
    ctx.fillRect(0, 0, width, height);
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(width, height) * 0.65);
    glow.addColorStop(0, tint(hue, 0.34, 43));
    glow.addColorStop(0.48, tint(hue + 40, 0.13, 35));
    glow.addColorStop(1, 'rgba(7,10,16,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    /** @param {number} u @param {number} v */
    function position(u, v) {
      const angle = (u - focus) * 4.5;
      const depth = 1 / (1.15 + Math.abs(u - focus) * 1.6);
      return {
        x:
          width * (0.055 + (0.89 * (left + Math.atan((u - focus) * lens))) / span) +
          pointerX * depth * 8,
        y:
          cy +
          Math.sin(angle * 1.25 + t) * height * 0.125 +
          v * height * depth * zoom * 0.78 +
          pointerY * depth * 6,
        depth
      };
    }

    // Layered spectral filaments remain ambient rather than synthetic observations.
    ctx.globalCompositeOperation = 'screen';
    const spectrum = ctx.createLinearGradient(0, height, width, 0);
    spectrum.addColorStop(0, tint(hue + 50, 0.12, 62));
    spectrum.addColorStop(0.43, tint(hue, 0.58, 72));
    spectrum.addColorStop(0.75, tint(hue - 45, 0.36, 69));
    spectrum.addColorStop(1, tint(hue + 20, 0.04, 65));
    for (let band = 0; band < 33; band++) {
      ctx.beginPath();
      for (let step = 0; step <= 56; step++) {
        const u = (step / 56) * 1.4 - 0.2;
        const v = (band - 16) * 0.018 + Math.sin(u * 9 + band * 0.24 + t) * 0.13;
        const p = position(u, v);
        if (step === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.strokeStyle = band % 6 === 0 ? spectrum : tint(hue + band * 3 - 45, 0.13);
      ctx.lineWidth = band % 6 === 0 ? 1.15 : 0.65;
      ctx.stroke();
    }
    for (const particle of particles) {
      const p = position(particle.u, particle.v + Math.sin(particle.phase + t * 3) * 0.025);
      if (p.x < -4 || p.x > width + 4 || p.y < 0 || p.y > height) continue;
      ctx.fillStyle = tint(hue + particle.v * 100, particle.alpha * p.depth, 76);
      ctx.fillRect(p.x, p.y, particle.size * p.depth, particle.size * p.depth);
    }
    ctx.globalCompositeOperation = 'source-over';
    if (moving && pointerGlow) {
      const x = cx + pointerX * width;
      const y = height * (0.5 + pointerY);
      const light = ctx.createRadialGradient(x, y, 0, x, y, 90);
      light.addColorStop(0, tint(hue, 0.12 * pointerGlow, 74));
      light.addColorStop(1, tint(hue, 0));
      ctx.fillStyle = light;
      ctx.fillRect(x - 90, y - 90, 180, 180);
    }

    // One foreground mark per configured domain or actual date. Missing stays hollow.
    moments.forEach((moment, i) => {
      const u = count === 1 ? 0.5 : i / (count - 1);
      const p = position(u, 0);
      if (p.x < -30 || p.x > width + 30) return;
      const selected = i === selection();
      const radius = (selected ? 6 : 2.5) + moment.weight * 3;
      if (moment.observed) {
        const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius * 4);
        halo.addColorStop(0, tint(moment.hue, 0.48, 82));
        halo.addColorStop(1, tint(moment.hue, 0));
        ctx.fillStyle = halo;
        ctx.fillRect(p.x - radius * 4, p.y - radius * 4, radius * 8, radius * 8);
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.strokeStyle = selected ? '#f4f5f6' : tint(moment.hue, 0.8);
      ctx.lineWidth = selected ? 1.5 : 0.8;
      if (moment.observed) {
        ctx.fillStyle = tint(moment.hue, 0.9, 85);
        ctx.fill();
      }
      ctx.stroke();
    });
    const shade = ctx.createLinearGradient(0, 0, 0, height);
    shade.addColorStop(0, 'rgba(7,10,16,0.45)');
    shade.addColorStop(0.35, 'rgba(7,10,16,0)');
    shade.addColorStop(0.72, 'rgba(7,10,16,0)');
    shade.addColorStop(1, 'rgba(7,10,16,0.65)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, width, height);
  }

  function stop() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }

  /** @param {number} time */
  function tick(time) {
    frame = 0;
    if (
      !visible ||
      document.hidden ||
      disposed ||
      document.documentElement.hasAttribute('data-universe-open')
    )
      return;
    if (time - last >= 32) {
      last = time;
      paint(time);
    }
    if (motion()) frame = requestAnimationFrame(tick);
  }

  function refresh() {
    stop();
    if (disposed) return;
    paint(performance.now());
    if (visible && !document.hidden && motion()) frame = requestAnimationFrame(tick);
  }

  function resize() {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    width = box.width;
    height = box.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    refresh();
  }

  const resizeObserver = new ResizeObserver(resize);
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) refresh();
    else stop();
  });
  const removal = new MutationObserver(() => {
    if (!canvas.isConnected) {
      disposed = true;
      stop();
      resizeObserver.disconnect();
      intersection.disconnect();
      removal.disconnect();
      document.removeEventListener('visibilitychange', refresh);
      document.removeEventListener('universechange', refresh);
      media.removeEventListener('change', refresh);
    }
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!motion() || event.pointerType === 'touch') return;
    pointerGlow = 1;
    const box = canvas.getBoundingClientRect();
    pointerX = (event.clientX - box.left) / Math.max(1, box.width) - 0.5;
    pointerY = (event.clientY - box.top) / Math.max(1, box.height) - 0.5;
  });
  canvas.addEventListener('pointerleave', () => {
    pointerGlow = 0;
    pointerX = 0;
    pointerY = 0;
  });
  canvas.addEventListener('journey-change', refresh);
  document.addEventListener('visibilitychange', refresh);
  document.addEventListener('universechange', refresh);
  media.addEventListener('change', refresh);
  resizeObserver.observe(canvas);
  intersection.observe(canvas);
  // Wait until the page has mounted before treating disconnection as disposal.
  requestAnimationFrame(() => {
    if (!canvas.isConnected) {
      disposed = true;
      stop();
      resizeObserver.disconnect();
      intersection.disconnect();
      document.removeEventListener('visibilitychange', refresh);
      document.removeEventListener('universechange', refresh);
      media.removeEventListener('change', refresh);
      return;
    }
    removal.observe(document.body, { childList: true, subtree: true });
    resize();
  });
}

/**
 * @param {Moment[]} moments @param {string} title @param {boolean} historical
 * @param {(index:number)=>void} open @param {(index:number)=>void} [onSelect]
 */
function scene(moments, title, historical, open, onSelect = () => {}) {
  const root = el('section', '', 'journey');
  const stage = el('div', '', 'journey-stage');
  const canvas = el('canvas', '', 'journey-canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const heading = el('div', '', 'journey-heading');
  heading.append(el('span', historical ? 'THE JOURNEY / EVIDENCE' : 'YUTORI / LIVE EVIDENCE'));
  heading.append(el('h2', title));
  const readout = el('div', '', 'journey-readout');
  const label = el('strong'),
    detail = el('p');
  readout.append(label, detail);
  stage.append(canvas, heading, readout);
  root.append(stage);
  if (!moments.length) {
    label.textContent = 'No configured evidence';
    detail.textContent = 'The environment does not invent observations.';
    return root;
  }
  let selected = historical ? moments.length - 1 : 0;
  const input = el('input');
  input.type = 'range';
  input.min = '0';
  input.max = String(moments.length - 1);
  input.step = '1';
  const inputLabel = historical ? 'Travel through recorded dates' : 'Select life domain';
  input.setAttribute('aria-label', inputLabel);
  const prev = button('←', () => seek(selected - 1)),
    next = button('→', () => seek(selected + 1));
  prev.setAttribute('aria-label', 'Previous evidence');
  next.setAttribute('aria-label', 'Next evidence');
  const controls = el('div', '', 'journey-controls');
  controls.append(prev, input, next);
  const actionLabel = historical ? 'Open selected date' : 'Open Life Patterns';
  const action = button(actionLabel, () => open(selected));
  const footer = el('div', '', 'journey-footer');
  const legend = el('small', 'Filled = recorded · hollow = unknown');
  footer.append(legend, action);
  const track = el('div', '', 'journey-track');
  const sticky = el('div', '', 'journey-sticky');
  sticky.append(stage, controls, footer);
  track.append(sticky);
  root.replaceChildren(track);

  /** @param {number} index */
  function select(index) {
    selected = Math.max(0, Math.min(moments.length - 1, index));
    const moment = moments[selected];
    input.value = String(selected);
    input.setAttribute('aria-valuetext', moment.label + ' · ' + moment.detail);
    label.textContent = moment.label;
    detail.textContent = moment.detail;
    prev.disabled = selected === 0;
    next.disabled = selected === moments.length - 1;
    canvas.dispatchEvent(new Event('journey-change'));
    onSelect(selected);
  }

  const stickyTop = () => parseFloat(getComputedStyle(sticky).top) || 0;
  function syncScroll() {
    if (track.dataset.travel !== 'true') return;
    const travel = track.offsetHeight - sticky.offsetHeight;
    if (travel <= 0) return;
    const progress = (stickyTop() - track.getBoundingClientRect().top) / travel;
    const index = momentIndex(progress, moments.length);
    if (index !== selected) select(index);
  }

  /** @param {number} index */
  function seek(index) {
    select(index);
    if (track.dataset.travel !== 'true') return;
    const travel = track.offsetHeight - sticky.offsetHeight;
    const fraction = selected / Math.max(1, moments.length - 1);
    const top =
      window.scrollY + track.getBoundingClientRect().top - stickyTop() + fraction * travel;
    window.scrollTo(0, top);
  }

  input.addEventListener('input', () => {
    seek(Number(input.value));
  });
  if (historical && moments.length > 1) {
    const toggle = button('Scroll through time', () => {
      const enabled = track.dataset.travel !== 'true';
      track.dataset.travel = String(enabled);
      toggle.textContent = enabled ? 'Exit scroll journey' : 'Scroll through time';
      toggle.setAttribute('aria-pressed', String(enabled));
      if (enabled) {
        window.addEventListener('scroll', syncScroll, { passive: true });
        window.scrollTo(0, window.scrollY + track.getBoundingClientRect().top - stickyTop());
        syncScroll();
      } else {
        window.removeEventListener('scroll', syncScroll);
      }
    });
    toggle.setAttribute('aria-pressed', 'false');
    sticky.append(toggle);
    const removal = new MutationObserver(() => {
      if (!root.isConnected) {
        window.removeEventListener('scroll', syncScroll);
        removal.disconnect();
      }
    });
    requestAnimationFrame(() => {
      if (root.isConnected) removal.observe(document.body, { childList: true, subtree: true });
    });
  }
  select(selected);
  renderField(canvas, moments, () => selected, true);
  return root;
}

// The same sky survives synchronous snapshot replacements. Only the data bindings change.
let chosenDomain = '';
const worlds = ['Horizon', 'Canopy', 'Orbit', 'Weave'];
let perspective = 'Horizon';
/** @param {string} name */
export function validWorld(name) {
  return worlds.includes(name) ? name : 'Horizon';
}
/** @type {{stage:HTMLDivElement,moments:Moment[],pick:(index:number)=>void,index:number}|undefined} */
let orbit;

/** @param {Snapshot} snapshot @param {()=>void} openPatterns @param {(id:string)=>void} capture @param {(id:string)=>void} showWeek @param {()=>void} journal */
export function dailyJourney(snapshot, openPatterns, capture, showWeek, journal) {
  perspective = validWorld(document.documentElement.dataset.world || '');
  const moments = domainMoments(snapshot);
  const root = el('section', '', 'journey home-sky');
  const empty = !moments.length;
  if (empty)
    moments.push({
      label: 'No scheduled activities',
      detail: '',
      energy: 0,
      weight: 0,
      observed: false,
      hue: 210
    });
  const rail = el('div', '', 'domain-path');
  rail.setAttribute('role', 'group');
  rail.setAttribute('aria-label', 'Select life domain');
  const evidence = el('div', '', 'domain-values');
  evidence.setAttribute('aria-live', 'polite');
  const buttons = moments.map((m, i) => {
    const b = button(m.label, () => pick(i), 'domain-choice');
    b.dataset.observed = String(m.observed);
    b.style.setProperty('--light', tint(m.hue, 1, 80));
    rail.append(b);
    return b;
  });
  if (!orbit || !orbit.stage.isConnected || orbit.moments.length !== moments.length) {
    const stage = el('div', '', 'journey-stage');
    const canvas = el('canvas', '', 'journey-canvas');
    canvas.setAttribute('aria-hidden', 'true');
    stage.append(el('div', '', 'sentinel-art'), el('div', '', 'valley-art'), canvas);
    const model = { stage, moments, pick, index: 0 };
    orbit = model;
    canvas.addEventListener('pick', (e) => {
      if (e instanceof CustomEvent) model.pick(e.detail);
    });
    orbitField(canvas, model.moments, () => model.index);
  }
  const current = orbit;
  const previouslyOpen =
    current.stage.dataset.locked === 'true' && current.stage.dataset.day === snapshot.day;
  current.stage.dataset.day = snapshot.day;
  current.moments.splice(0, current.moments.length, ...moments);
  current.pick = pick;
  current.stage.querySelectorAll('.scene-target,.goal-planet').forEach((node) => node.remove());
  const hasWeek =
    snapshot.day <= snapshot.today && snapshot.activities.some((a) => a.type === 'NUMBER');
  const note = dayActivities(snapshot).find((a) => a.type === 'TEXT');
  const canWrite = snapshot.writesEnabled && snapshot.day <= snapshot.today;
  const addMemory = () => (note && canWrite ? capture(note.id) : journal());
  const desk = () => root.dispatchEvent(new Event('open-desk', { bubbles: true }));
  const history = () =>
    root.dispatchEvent(new CustomEvent('inspect-domain', { bubbles: true, detail: '' }));
  const core = button(
    '',
    () => root.dispatchEvent(new Event('goal-map', { bubbles: true })),
    'goal-planet'
  );
  core.setAttribute('aria-label', 'Open goal map');
  current.stage.append(core);
  /** @param {string} world @param {string} label @param {()=>void} visit @param {string} kind @param {number} [slot] */
  function target(world, label, visit, kind, slot = 0) {
    const spot = button('', visit, 'scene-target ' + kind);
    spot.dataset.scene = world;
    spot.dataset.slot = String(slot);
    spot.setAttribute('aria-label', label);
    current.stage.append(spot);
  }
  target('Canopy', 'Open journal', journal, 'heartwood');
  if (note && canWrite) target('Canopy', 'Add a memory', addMemory, 'branch-tip', 1);
  target('Canopy', 'Dated records', history, 'branch-tip', 2);
  target('Horizon', 'Commitments', desk, 'landmark', 0);
  if (canWrite) target('Horizon', 'Quick add', () => capture(''), 'landmark', 1);
  if (hasWeek) target('Horizon', 'This week', () => showWeek(''), 'landmark', 2);
  target(
    'Weave',
    'Change vision',
    () => current.stage.dispatchEvent(new Event('vision-next')),
    'vision-center'
  );
  const guide = el('span', '', 'breath-guide');
  guide.hidden = true;
  guide.setAttribute('role', 'status');
  root.append(guide);
  current.stage.querySelectorAll('.knot').forEach((node, i) => {
    if (!(node instanceof HTMLButtonElement)) return;
    const m = moments[i];
    node.disabled = false;
    const label = el('span', m.label, 'pin-label');
    node.replaceChildren(label);
    node.setAttribute('aria-label', m.label + ' · ' + m.detail);
    node.dataset.observed = String(m.observed);
    node.style.setProperty('--light', tint(lightHue(i), 1, 76));
  });
  const lens = el('section', '', 'light-lens'),
    title = el('h2'),
    count = el('p', '', 'sub');
  const close = button('×', () => collapse(true), 'leave-light');
  close.setAttribute('aria-label', 'Close light');
  const explore = button(
    '',
    () => {
      if (perspective === 'Canopy') return addMemory();
      if (perspective === 'Horizon') return desk();
      if (perspective === 'Weave') {
        guide.hidden = !guide.hidden;
        if (!guide.hidden) guide.dataset.start = String(performance.now());
        breathe();
        updateExplore();
        refresh();
        return;
      }
      if (empty) return openPatterns();
      if (!lens.hidden) collapse(true);
      else pick(current.index);
    },
    'explore'
  );
  let timer = 0;
  function breathe() {
    clearTimeout(timer);
    if (guide.hidden) return;
    const elapsed = (performance.now() - Number(guide.dataset.start)) % 10000;
    guide.textContent = elapsed < 4000 ? 'Breathe in' : 'Breathe out';
    timer = window.setTimeout(
      () => {
        if (guide.isConnected) breathe();
      },
      Math.ceil((elapsed < 4000 ? 4000 : 10000) - elapsed)
    );
  }
  function updateExplore() {
    const label =
      perspective === 'Canopy'
        ? note && canWrite
          ? 'Add a memory'
          : 'Read memories'
        : perspective === 'Weave'
          ? guide.hidden
            ? 'Breathe'
            : 'Stop breathing guide'
          : perspective === 'Horizon'
            ? 'Commitments'
            : empty
              ? 'Life patterns'
              : 'Activities';
    explore.replaceChildren(
      glyph(perspective === 'Canopy' ? 'book' : perspective === 'Horizon' ? 'calendar' : 'pulse'),
      el('span', label)
    );
    explore.setAttribute('aria-label', label);
    if (perspective !== 'Orbit') explore.removeAttribute('aria-expanded');
    if (perspective === 'Weave') explore.setAttribute('aria-pressed', String(!guide.hidden));
    else explore.removeAttribute('aria-pressed');
  }
  const records = button(
    'View recent records',
    () => {
      root.dispatchEvent(
        new CustomEvent('inspect-domain', { bubbles: true, detail: chosenDomain })
      );
    },
    'inspect-sources'
  );
  lens.append(close, title, count, rail, evidence, records);
  function collapse(focus = false) {
    lens.hidden = true;
    current.stage.dataset.locked = 'false';
    explore.setAttribute('aria-expanded', 'false');
    if (focus) explore.focus({ preventScroll: true });
    refresh();
  }
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !lens.hidden) collapse(true);
  });
  current.stage.onclick = (e) => {
    if (e.target !== current.stage && !(e.target instanceof HTMLCanvasElement)) return;
    if (!lens.hidden) collapse(true);
  };
  function refresh() {
    current.stage.querySelector('canvas')?.dispatchEvent(new Event('journey-change'));
  }
  /** @param {number} index */
  function pick(index) {
    const m = moments[index];
    picker.open = false;
    lens.hidden = false;
    current.stage.dataset.locked = 'true';
    explore.setAttribute('aria-expanded', 'true');
    title.textContent = m.label;
    count.textContent = m.detail;
    if (root.isConnected && !rail.contains(document.activeElement))
      close.focus({ preventScroll: true });
    chosenDomain = m.label;
    records.hidden = !snapshot.events.some((e) =>
      snapshot.activities.some(
        (a) => a.id === e.activity && (a.dimension.trim() || 'Observations') === m.label
      )
    );
    current.index = index;
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === index)));
    if (rail.isConnected && rail.scrollWidth > rail.clientWidth)
      rail.scrollLeft =
        buttons[index].offsetLeft - (rail.clientWidth - buttons[index].offsetWidth) / 2;
    evidence.replaceChildren();
    const subset = dayActivities(snapshot).filter(
      (a) => (a.dimension.trim() || 'Observations') === m.label
    );
    for (const a of subset) {
      const row = button('', () => capture(a.id), 'journey-record');
      const value =
        a.value === null
          ? 'Not recorded'
          : a.type === 'TEXT'
            ? 'Entry recorded'
            : formatValue(a.value, a.unit);
      row.append(el('span', a.name), el('strong', value));
      row.disabled = !snapshot.writesEnabled || snapshot.day > snapshot.today;
      const item = el('div', '', 'domain-item');
      item.append(row);
      if (a.type === 'NUMBER' && snapshot.day <= snapshot.today) {
        const history = button('', () => showWeek(a.id), 'to-history');
        history.append(glyph('chart'));
        history.title = 'View ' + a.name + ' through time';
        history.setAttribute('aria-label', history.title);
        item.append(history);
      } else if (a.type === 'TEXT') {
        const book = button('', journal, 'to-history');
        book.append(glyph('book'));
        book.title = 'Open Journal for this day';
        book.setAttribute('aria-label', book.title);
        item.append(book);
      }
      evidence.append(item);
    }
    refresh();
  }
  const picker = el('details', '', 'view-picker'),
    summary = el('summary');
  const switcher = el('div', '', 'perspective');
  picker.append(summary, switcher);
  picker.addEventListener('toggle', () => {
    if (picker.open) collapse();
  });
  switcher.setAttribute('role', 'group');
  switcher.setAttribute('aria-label', 'Choose a world');
  const choices = worlds.map((name) => {
    const b = button('', () => change(name));
    const disc = el('span', '', 'world-icon');
    disc.append(glyph(name.toLowerCase()));
    b.append(disc, el('span', name));
    switcher.append(b);
    return b;
  });
  /** @param {string} next */
  function change(next) {
    if (next !== perspective) collapse();
    perspective = next;
    guide.hidden = true;
    clearTimeout(timer);
    updateExplore();
    current.stage.querySelectorAll('.scene-target').forEach((node) => {
      if (node instanceof HTMLElement) node.hidden = node.dataset.scene !== next;
    });
    if (next !== 'Orbit') evidence.replaceChildren();
    rail.replaceChildren(...(next === 'Orbit' && !empty ? buttons : []));
    picker.open = false;
    const [text, icon] =
      next === 'Orbit' && hasWeek
        ? ['This week', 'calendar']
        : next === 'Canopy'
          ? ['Journal', 'book']
          : next === 'Weave'
            ? ['Life patterns', 'chart']
            : ['My day', 'down'];
    down.replaceChildren(glyph(icon), el('span', text));
    summary.replaceChildren(glyph(next.toLowerCase()), el('span', next), glyph('chevron'));
    summary.setAttribute('aria-label', 'Change perspective');
    document.documentElement.dataset.world = next;
    choices.forEach((b, i) => b.setAttribute('aria-pressed', String(worlds[i] === next)));
    try {
      localStorage.setItem('yutori-world', next);
    } catch {}
    refresh();
  }
  const down = button(
    '',
    () => {
      if (perspective === 'Orbit' && hasWeek) return showWeek('');
      if (perspective === 'Canopy') return journal();
      if (perspective === 'Weave') return openPatterns();
      const review = document.querySelector('.review');
      review?.scrollIntoView({
        behavior:
          document.documentElement.dataset.motion === 'false' ||
          matchMedia('(prefers-reduced-motion:reduce)').matches
            ? 'instant'
            : 'smooth'
      });
      if (review instanceof HTMLElement) review.focus({ preventScroll: true });
    },
    'day-link'
  );
  const actions = el('div', '', 'day-story');
  actions.append(explore, down);
  root.append(current.stage, lens, picker, actions);
  change(perspective);
  current.index = Math.max(
    0,
    moments.findIndex((m) => m.label === chosenDomain)
  );
  if (previouslyOpen && perspective === 'Orbit' && !empty) pick(current.index);
  else collapse();
  return root;
}
/** @param {Series} data @param {string} domain @param {(day:string)=>void} openDay */
export function historicalJourney(data, domain, openDay) {
  return scene(historyMoments(data, domain), 'A passage through time', true, (index) => {
    const point = data.points[index];
    if (point) openDay(point.date);
  });
}
// Keep the projected positions in CSS pixels for both hit targets and light trails.
/** @param {number} w @param {number} h @param {number} t @param {number} tilt */
function projection(w, h, t, tilt) {
  const r = Math.min(w * 0.167, h * 0.284);
  const a = -0.325 + 0.029 * Math.sin(t * 0.067) + tilt * 0.07;
  const x = w * 0.5 + r * tilt * 0.1,
    y = h * 0.5;
  const rx = Math.min(w * 0.396, h * 0.73);
  const ry = Math.min(h * 0.316, rx * 0.624);
  const phi = -0.15;
  /** @param {number} theta */
  function locate(theta) {
    const u = rx * Math.cos(theta),
      v = ry * Math.sin(theta);
    return {
      x: x + u * Math.cos(phi) - v * Math.sin(phi),
      y: y + u * Math.sin(phi) + v * Math.cos(phi)
    };
  }
  return { x, y, r, a, locate };
}
/** @param {number} i */
function lightHue(i) {
  return [168, 38, 260, 203, 337, 85][i % 6];
}

/** @param {number} slot @param {number} w @param {number} h */
function anchor(slot, w, h) {
  const width = Math.max(w, (h * 1672) / 941),
    height = (width * 941) / 1672;
  // Use the nearer bend and the last visible blossoms in a portrait crop.
  const [u, v] = (
    width > w * 1.65
      ? [
          [0.625, 0.47],
          [0.418, 0.435],
          [0.636, 0.66],
          [0.432, 0.645],
          [0.606, 0.267],
          [0.589, 0.563]
        ]
      : [
          [0.625, 0.47],
          [0.292, 0.21],
          [0.721, 0.721],
          [0.432, 0.645],
          [0.626, 0.267],
          [0.897, 0.848]
        ]
  )[slot];
  return {
    x: Math.min(w - 34, Math.max(34, w * 0.54 + (u - 0.54) * width)),
    y: Math.min(h - 34, Math.max(34, h * 0.5 + (v - 0.5) * height))
  };
}
/** @param {CanvasRenderingContext2D} c @param {number} slot @param {Pick<Moment,"energy"|"weight">} m @param {number} t @param {number} radius */
function illuminate(c, slot, m, t, radius) {
  const energy = m.energy ?? m.weight;
  const colour = ['#ffb747', '#ffa2be', '#ffc880', '#ffe8bc', '#addfff', '#b5fff2'][slot];
  const water = slot === 2 || slot === 5;
  c.save();
  if (water) c.scale(1.3, 0.33);
  const glow = c.createRadialGradient(0, 0, 0, 0, 0, radius);
  glow.addColorStop(0, colour + 'aa');
  glow.addColorStop(0.3, colour + '42');
  glow.addColorStop(1, colour + '00');
  c.fillStyle = glow;
  c.fillRect(-radius, -radius, 2 * radius, 2 * radius);
  c.fillStyle = colour;
  c.strokeStyle = colour;
  if (water && document.documentElement.dataset.water !== 'false')
    for (let n = 0; n < 3; n++) {
      const phase = (n / 3 + t * 0.22) % 1;
      c.globalAlpha = (1 - phase) * (0.42 + 0.5 * energy);
      c.beginPath();
      c.arc(0, 0, radius * phase, 0, Math.PI * 2);
      c.stroke();
    }
  const density = document.documentElement.dataset.particles;
  const quiet =
    (slot === 1 && document.documentElement.dataset.organic === 'false') ||
    (water && document.documentElement.dataset.water === 'false');
  const count =
    quiet || density === 'off' ? 0 : (density === 'soft' ? 0.45 : 1) * (24 + energy * 155);
  for (let n = 0; n < count; n++) {
    const seed = noise(n + 25),
      a = n * 2.4 + t * (0.22 + seed * 0.28);
    const phase = (noise(n + 41) + t * 0.096) % 1;
    const r = radius * phase * noise(n + 782);
    const petal = slot === 1;
    const x = petal ? (seed - 0.5) * radius * 2 + 8 * Math.sin(a) : Math.cos(a) * r;
    const y = petal ? (phase - 0.24) * radius * 2 : Math.sin(a) * r * noise(n + 83);
    c.globalAlpha = Math.sin(Math.PI * phase) * (0.62 + 0.34 * Math.cos(a * 3));
    c.beginPath();
    c.ellipse(x, y, petal ? 2.8 : water ? 3 : 1.25, 0.5 + seed, water ? 0 : a, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}
/** @param {HTMLCanvasElement} canvas @param {Moment[]} moments @param {()=>number} selection */
function orbitField(canvas, moments, selection) {
  const ctx = canvas.getContext('2d'),
    host = canvas.parentElement;
  if (!host) return;
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const knots = moments.map((m, i) => {
    const knot = button(
      '',
      () => canvas.dispatchEvent(new CustomEvent('pick', { detail: i })),
      'knot'
    );
    host.append(knot);
    return knot;
  });
  const plate = host.querySelector('.sentinel-art');
  const hill = host.querySelector('.valley-art');
  let frame = 0,
    visible = false,
    last = 0,
    tilt = 0,
    px = 0,
    pausedAt = 0,
    offset = 0,
    zoom = 0;
  function refresh() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw);
  }
  const vision = visions(host, refresh);
  /** @param {number} time @param {boolean} paint */
  function layout(time, paint) {
    if (!host) return;
    const w = host.clientWidth || 320,
      h = host.clientHeight || 480;
    const still = media.matches || document.documentElement.dataset.motion === 'false';
    const t = still ? 0 : time / 1000;
    const paused =
      Boolean(host.querySelector('.knot:hover, .knot:focus-visible')) ||
      host.dataset.locked === 'true';
    if (paused && !pausedAt) pausedAt = time;
    if (!paused && pausedAt) {
      offset += time - pausedAt;
      pausedAt = 0;
    }
    if (!paused) tilt = still ? 0 : tilt + (px - tilt) * 0.08;
    const orbitTime = still ? 0 : ((pausedAt || time) - offset) / 1000;
    const index = selection(),
      count = Math.min(moments.length, 6);
    const v = projection(w, h, orbitTime, tilt);
    const selected = host.dataset.locked === 'true';
    const target = selected ? (perspective === 'Canopy' ? 0.132 : 0.085) : 0;
    zoom = still ? 0 : zoom + (target - zoom) * 0.16;
    const scale = 1 + zoom;
    const planet = perspective === 'Orbit';
    const prefs = document.documentElement.dataset;
    const tree = perspective === 'Canopy';
    const density =
      prefs.particles === 'off'
        ? 0
        : (prefs.particles === 'soft' ? 0.35 : 1) * (prefs.quality === 'economy' ? 0.5 : 1);
    const rows = Array.from(
      { length: count },
      (_, k) => moments[moments.length > 6 ? (index + k) % moments.length : k]
    );
    const power = rows.reduce((n, m) => n + (m.energy ?? 0), 0) / count;
    if (ctx && paint) {
      const dpr = Math.min(devicePixelRatio, 1.6, Math.sqrt(2100000 / (w * h)));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (planet) {
        ctx.save();
        ctx.translate(v.x, v.y);
        ctx.rotate(v.a);
        giant(ctx, v.r * scale, t);
        ctx.restore();
      }
      if (perspective === 'Weave') vision.paint(ctx, w, h, time, still, density, tilt);
      else vision.reset();
      if (planet) {
        // A filament in the same plane as the moving buttons.
        ctx.beginPath();
        for (let j = 0; j <= 180; j++) {
          const p = v.locate((j * Math.PI) / 90);
          ctx.lineTo(p.x, p.y);
        }
        ctx.strokeStyle = '#fce2b94a';
        ctx.lineWidth = 0.76;
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'lighter';
    }
    const valley =
      perspective === 'Horizon' && document.documentElement.dataset.sky === 'cinematic';
    const date = new Date();
    const sun = grade(date.getHours() + date.getMinutes() / 60);
    const sw = Math.max(w, Math.min((h * 1817) / 866, w * 2.68));
    const sh = (sw * 866) / 1817;
    const top = (h - sh) * 0.46;
    const push = still ? 0 : zoom * 1.48 + 0.034 * (1 - Math.cos(t * 0.155));
    // Dolly toward the selected branch while keeping the far sky quiet.
    const point = { x: sw / 2, y: sh / 2 };
    const tx = (w - sw * (1 + push)) / 2 + tilt * 12 + (sw * 0.5 - point.x) * zoom * 1.32;
    const ty = top - sh * push * 0.39 + (sh * 0.39 - point.y) * zoom;
    const pw = sw * (1 + push),
      ph = sh * (1 + push);
    if (tree && plate instanceof HTMLElement) {
      const heart = host.querySelector('.heartwood');
      if (heart instanceof HTMLElement) {
        heart.style.left = tx + pw * 0.5 + 'px';
        heart.style.top = ty + ph * 0.55 + 'px';
      }
      plate.style.width = sw + 'px';
      plate.style.height = sh + 'px';
      plate.style.transform = 'translate3d(' + tx + 'px,' + ty + 'px,0) scale(' + (1 + push) + ')';
      plate.style.filter = 'hue-rotate(' + sun.hue + 'deg) brightness(' + sun.level + ')';
    }
    if (valley && hill instanceof HTMLElement)
      hill.style.filter = 'brightness(' + (0.52 + 0.36 * sun.warm) + ')';
    if (ctx && paint && (tree || valley)) {
      if (density) air(ctx, w, h, t, tilt, density, tree);
      if (valley)
        valleyLight(
          ctx,
          w,
          h,
          t,
          density,
          power,
          prefs.water !== 'false',
          prefs.organic !== 'false'
        );
      if (tree) {
        ctx.save();
        ctx.translate(tx, ty);
        if (prefs.organic !== 'false') flight(ctx, pw, ph, t);
        branches(
          ctx,
          pw,
          ph,
          t,
          density,
          power,
          sun.warm,
          selected ? (moments.length > 6 ? 0 : index) : -1,
          rows,
          still
            ? 0
            : Math.max(
                0,
                1 - (time - Number(document.documentElement.dataset.bloom || -5000)) / 1800
              )
        );
        ctx.restore();
      }
    }
    if (tree)
      host.querySelectorAll('.branch-tip').forEach((node) => {
        if (!(node instanceof HTMLElement)) return;
        const slot = Number(node.dataset.slot);
        const p = bud(slot, pw, ph);
        const x = Math.max(46, Math.min(w - 46, tx + p.x)),
          y = Math.max(90, Math.min(h - 96, ty + p.y));
        node.style.left = x + 'px';
        node.style.top = y + 'px';
        if (ctx && paint)
          firefly(
            ctx,
            x,
            y,
            { energy: power, weight: power, observed: power > 0 },
            t,
            node.matches(':hover,:focus-visible'),
            slot,
            density
          );
      });
    if (valley) {
      host.querySelectorAll('.landmark').forEach((node) => {
        if (!(node instanceof HTMLButtonElement)) return;
        const slot = Number(node.dataset.slot),
          point = anchor(slot, w, h);
        node.style.left = point.x + 'px';
        node.style.top = point.y + 'px';
        if (ctx && paint) {
          ctx.save();
          ctx.translate(point.x, point.y);
          illuminate(
            ctx,
            slot,
            { energy: node.matches(':hover') ? 0.78 : 0.08, weight: 0 },
            t,
            Math.min(44, w * 0.078)
          );
          ctx.restore();
        }
      });
    }
    knots.forEach((knot, i) => {
      const k = moments.length > 6 ? (i - index + moments.length) % moments.length : i;
      const hide = !planet || k >= count || !moments[i].detail;
      if (knot.hidden !== hide) knot.hidden = hide;
      const active = selected && index === i;
      if (knot.getAttribute('aria-pressed') !== String(active))
        knot.setAttribute('aria-pressed', String(active));
      if (knot.hidden) return;
      // Keep names in stable sectors while individual particles drift.
      const angle =
        (count === 3 ? [0.69, 4.28, 2.51][k] : 0.63 + (6.283185 * k) / count) +
        0.052 * Math.sin(orbitTime * 0.13 + i);
      const p = v.locate(angle);
      knot.style.left = p.x + 'px';
      knot.style.top = p.y + 'px';
      const side = p.y > v.y ? 'bottom' : 'top';
      if (knot.dataset.side !== side) knot.dataset.side = side;
      if (!planet || !ctx || !paint || !moments[i].observed) return;
      const m = moments[i];
      const hue = lightHue(i);
      ctx.strokeStyle = tint(hue, 0.88, 75);
      ctx.lineWidth = 1.4;
      const span = (6.283185 / count) * m.weight * 0.84;
      ctx.beginPath();
      for (let j = 0; j <= 72; j++) {
        const q = v.locate(angle - (span * j) / 72);
        ctx.lineTo(q.x, q.y);
      }
      ctx.stroke();
      if (document.documentElement.dataset.particles !== 'off') {
        ctx.fillStyle = tint(hue, 0.84, 78);
        for (let j = 0; j < 340 * m.weight; j++) {
          const u = (noise(j + 31) + t * 0.052) % 1;
          const q = v.locate(angle - span * u);
          const spread = (0.012 + 0.08 * u) * v.r;
          const size = 0.55 + noise(j + 62) * 1.4;
          ctx.globalAlpha = 1 - u;
          ctx.fillRect(
            q.x + spread * (noise(j) - 0.5),
            q.y + spread * (noise(j + 34) - 0.5),
            size,
            size
          );
        }
        ctx.globalAlpha = 1;
      }
    });
    if (ctx) ctx.globalCompositeOperation = 'source-over';
  }
  /** @param {number} time */
  function draw(time) {
    frame = 0;
    if (!visible || document.hidden || document.documentElement.hasAttribute('data-universe-open'))
      return;
    const still = media.matches || document.documentElement.dataset.motion === 'false';
    if (
      still ||
      time - last >= (document.documentElement.dataset.quality === 'economy' ? 50 : 33)
    ) {
      last = time;
      layout(time, true);
    }
    if (!still) refresh();
  }
  host.addEventListener('pointermove', (e) => {
    px = (e.clientX - host.getBoundingClientRect().left) / host.clientWidth - 0.5;
  });
  host.addEventListener('pointerleave', () => {
    px = 0;
  });
  function place() {
    layout(performance.now(), false);
    refresh();
  }
  canvas.addEventListener('journey-change', () => {
    const sky = document.querySelector('.space');
    if (sky instanceof HTMLElement) sky.dataset.hue = String(moments[selection()].hue);
    place();
  });
  const observer = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    refresh();
  });
  const resize = new ResizeObserver(place);
  const image = document.getElementById('art-storms');
  const removal = new MutationObserver(() => {
    if (canvas.isConnected) return;
    visible = false;
    cancelAnimationFrame(frame);
    observer.disconnect();
    resize.disconnect();
    removal.disconnect();
    vision.dispose();
    image?.removeEventListener('load', refresh);
    media.removeEventListener('change', refresh);
    document.removeEventListener('visibilitychange', refresh);
    document.removeEventListener('universechange', refresh);
  });
  queueMicrotask(() => {
    if (!host.isConnected) return;
    place();
    observer.observe(host);
    resize.observe(host);
    removal.observe(document.body, { childList: true, subtree: true });
    media.addEventListener('change', refresh);
    document.addEventListener('visibilitychange', refresh);
    document.addEventListener('universechange', refresh);
    image?.addEventListener('load', refresh);
  });
}
export const garden = gardenHome;
