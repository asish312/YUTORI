import { el, button } from '../../shared/ui/index.mjs';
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

/** @param {Series} data @param {string} domain @param {(day:string)=>void} openDay */
export function historicalJourney(data, domain, openDay) {
  return scene(historyMoments(data, domain), 'A passage through time', true, (index) => {
    const point = data.points[index];
    if (point) openDay(point.date);
  });
}
