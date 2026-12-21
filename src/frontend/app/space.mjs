import { skyDome } from './firmament.mjs';
import { heavens, random } from './celestial.mjs';
import { habitat } from './habitat.mjs';
import { groveState } from '../entities/day/index.mjs';
import { validWorld } from '../widgets/evidence-journey/index.mjs';
import { el } from '../shared/ui/index.mjs';
/** Persistent camera. Keep the stars in world coordinates as the page moves. */
export function space() {
  const root = document.documentElement;
  // Only the older worlds hide controls to expose their full-screen scenes.
  const homeActive = () =>
    root.dataset.world !== 'Continuum' &&
    root.dataset.route === 'today' &&
    !root.hasAttribute('data-universe-open');
  document.addEventListener(
    'click',
    (event) => {
      if (
        !homeActive() ||
        !(event.target instanceof Element) ||
        document.querySelector('dialog[open]')
      )
        return;
      if (root.dataset.world === 'Garden' && event.target.closest('.garden')) return;
      if (
        !root.hasAttribute('data-revealed') &&
        event.clientY >= window.innerHeight * 0.88 &&
        event.target.closest('.opening') &&
        !event.target.closest('button,details') &&
        document.querySelector('.fab:not([hidden]):not(.companion)')
      ) {
        document.dispatchEvent(new Event('quickcapture'));
        return;
      }
      if (!root.hasAttribute('data-revealed')) root.setAttribute('data-revealed', '');
      else if (
        event.target.closest('.opening') &&
        !event.target.closest('button, a, details, input, select, .light-lens, .day-story') &&
        !document.querySelector('.light-lens:not([hidden]),.view-picker[open]')
      )
        root.removeAttribute('data-revealed');
    },
    true
  );
  document.addEventListener(
    'keydown',
    (event) => {
      if (!homeActive()) return;
      if (
        event.key === 'Escape' &&
        !document.querySelector('dialog[open]') &&
        root.dataset.world === 'Garden'
      ) {
        document.querySelector('.garden')?.dispatchEvent(new Event('rest'));
        window.scrollTo(0, 0);
      }
      if (event.key === 'Tab' || (event.key === 'Enter' && root.dataset.world !== 'Garden'))
        root.setAttribute('data-revealed', '');
      if (
        event.key === 'Escape' &&
        !document.querySelector('dialog[open],.light-lens:not([hidden]),.view-picker[open]')
      )
        root.removeAttribute('data-revealed');
    },
    true
  );
  window.addEventListener(
    'scroll',
    () => {
      if (homeActive() && scrollY > 12) root.setAttribute('data-revealed', '');
    },
    { passive: true }
  );
  // An open tool can be put away without losing the current selection.
  const quiet = () => root.hasAttribute('data-quiet');
  document.addEventListener('click', (event) => {
    if (
      root.dataset.route === 'today' ||
      document.querySelector('dialog[open]') ||
      root.hasAttribute('data-universe-open')
    )
      return;
    if (quiet()) root.removeAttribute('data-quiet');
    else if (event.target instanceof Element && event.target.matches('body,html,#app,main'))
      root.setAttribute('data-quiet', '');
  });
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Tab') root.removeAttribute('data-quiet');
      if (
        event.key === 'Escape' &&
        root.dataset.route !== 'today' &&
        !document.querySelector('dialog[open]') &&
        !root.hasAttribute('data-universe-open') &&
        !(event.target instanceof Element && event.target.closest('input,textarea,select'))
      )
        root.toggleAttribute('data-quiet');
    },
    true
  );
  const sky = document.createElement('canvas');
  sky.className = 'space';
  sky.setAttribute('aria-hidden', 'true');
  const layers = el('div', '', 'backdrop');
  layers.setAttribute('aria-hidden', 'true');
  const lake = el('div', '', 'horizon-art'),
    grove = el('div', '', 'canopy-art');
  layers.append(lake, grove);
  const horizon = habitat(lake),
    canopy = habitat(grove);
  /** @type {ReturnType<typeof groveState>|undefined} */
  let data;
  document.body.prepend(layers, sky);
  // A tab gets one entrance. Date changes, mutations and reloads are immediate.
  const navigation = performance.getEntriesByType('navigation')[0];
  let entering =
    !(navigation instanceof PerformanceNavigationTiming) || navigation.type === 'navigate';
  try {
    entering = entering && !sessionStorage.getItem('yutori-arrived');
    sessionStorage.setItem('yutori-arrived', '1');
  } catch {}
  document.documentElement.dataset.entering = String(entering);
  let world = 'Continuum';
  const requested = new URLSearchParams(location.search).get('world');
  if (requested === 'Garden' || (requested && validWorld(requested) === requested))
    world = requested;
  document.documentElement.dataset.world = world;

  const media = matchMedia('(prefers-reduced-motion: reduce)');
  function camera() {
    const home = document.documentElement.dataset.route === 'today';
    const amount = home ? Math.min(1, Math.max(0, scrollY / Math.max(innerHeight, 1))) : 0;
    const still = media.matches || document.documentElement.dataset.motion === 'false';
    layers.style.opacity = String(1 - amount * 0.93);
    document.documentElement.dataset.travelling = String(amount > 0.53);
    layers.style.transform = still ? 'none' : 'scale(' + (1 + amount * 0.44) + ')';
  }
  let next = 0;
  function queue() {
    if (!next)
      next = requestAnimationFrame(() => {
        next = 0;
        camera();
      });
  }
  new MutationObserver(queue).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-route', 'data-motion']
  });
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  media.addEventListener('change', queue);
  camera();
  const ctx = sky.getContext('2d');
  /** @param {import('../../contracts/api.mjs').Snapshot} s */
  function update(s) {
    data = groveState(s);
    if (ctx) refresh();
  }
  /** @type {ReturnType<typeof import('../widgets/living-horizon/index.mjs').horizonClock>} */
  let clock;
  /** @param {typeof clock} value */
  update.setSky = (value) => {
    clock = value;
    if (
      document.documentElement.dataset.motion === 'false' ||
      matchMedia('(prefers-reduced-motion:reduce)').matches
    )
      document
        .querySelector('.home-sky .journey-canvas')
        ?.dispatchEvent(new Event('journey-change'));
    if (ctx) refresh();
  };
  if (!ctx) return update;
  const stars = Array.from({ length: 1450 }, (_, i) => [
    random(i) - 0.5,
    random(i + 1500) - 0.5,
    random(i + 3000),
    random(i + 4500)
  ]);
  let x = 0,
    y = 0,
    dx = 0,
    dy = 0,
    last = 0,
    frame = 0,
    depth = 0;
  const start = performance.now();
  function refresh() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(draw);
  }
  /** @param {number} time */
  function draw(time) {
    frame = 0;
    if (!ctx || document.hidden || document.documentElement.hasAttribute('data-universe-open'))
      return;
    const still = media.matches || document.documentElement.dataset.motion === 'false';
    const prefs = document.documentElement.dataset;
    if (prefs.route === 'today' && prefs.world === 'Continuum') return;
    const economy = prefs.quality === 'economy' || (prefs.quality === 'auto' && innerWidth < 600);
    const particles = prefs.particles === 'off' ? 0 : prefs.particles === 'soft' ? 0.36 : 1;
    if (!still && time - last < (economy ? 48 : 32)) {
      refresh();
      return;
    }
    last = time;
    const w = innerWidth,
      h = innerHeight;
    if (sky.width !== w || sky.height !== h) {
      sky.width = w;
      sky.height = h;
    }
    const scroll = Math.max(0, scrollY / h);
    depth = still ? 0 : depth + (scroll - depth) * 0.12;
    x = still ? 0 : x + (dx - x) * 0.07;
    y = still ? 0 : y + (dy - y) * 0.07;
    const entry = still || !entering ? 0 : Math.pow(Math.max(0, 1 - (time - start) / 1600), 3);
    ctx.clearRect(0, 0, w, h);
    const route = document.documentElement.dataset.route;
    const hue =
      (route === 'journal'
        ? 174
        : route === 'life'
          ? 31
          : route === 'rhythm'
            ? 225
            : Number(sky.dataset.hue || 240)) +
      depth * 32;
    const night = document.documentElement.dataset.theme === 'obsidian';

    const glow = ctx.createRadialGradient(
      w * (0.72 + x * 0.15),
      h * (0.42 + y * 0.18),
      0,
      w * 0.7,
      h * 0.5,
      w * 0.8
    );
    glow.addColorStop(0, 'hsla(' + hue + ',60%,43%,.34)');
    glow.addColorStop(0.55, 'hsla(' + (hue + 20) + ',52%,24%,.17)');
    glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.globalAlpha = route === 'today' && prefs.sky === 'natural' ? 0.07 : night ? 0.18 : 1;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
    const scene = document.documentElement.dataset.world;
    const timeSec = still ? 0 : time / 1000;
    const natural = prefs.sky !== 'cinematic';
    const horizonView = route === 'today' && scene === 'Horizon';
    const illustrated = !natural || (route === 'today' && (scene === 'Orbit' || scene === 'Weave'));
    if (
      route === 'today' &&
      (scene === 'Garden' || scene === 'Canopy' || scene === 'Weave') &&
      scroll < 1
    ) {
      ctx.clearRect(0, 0, w, h);
      return;
    }
    if (route === 'journal') {
      canopy.paint(timeSec, data, clock);
      ctx.clearRect(0, 0, w, h);
      if (!still) refresh();
      return;
    }
    if (route === 'settings') {
      ctx.save();
      ctx.globalAlpha = 0.25;
      skyDome(ctx, clock, w, h, timeSec);
      ctx.restore();
      if (!still) refresh();
      return;
    }
    if (horizonView && natural && scroll < 1) horizon.paint(timeSec, data, clock);
    if (illustrated && !horizonView && route !== 'rhythm')
      heavens(ctx, w, h, timeSec, route || 'today', clock);
    else if (!horizonView && route !== 'today') {
      ctx.save();
      ctx.globalAlpha = 0.36;
      skyDome(ctx, clock, w, h, timeSec);
      ctx.restore();
    }
    // Draw a slow current in the space between the lake and the dated journey.
    // Its velocity is independent of the camera and of observation counts.
    if (particles && route === 'today' && scroll > 0.15) {
      const fade = particles * Math.min(1, (scroll - 0.15) * 1.5);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < (w < 700 ? 430 : 1250); i++) {
        const [a, b, c, d] = stars[i];
        const u = (c + timeSec * (0.022 + 0.012 * d)) % 1;
        const theta = u * 5.6 + depth * 0.82 + timeSec * 0.087;
        const ribbon = Math.sin(theta + Math.sin(theta * 1.62) * 0.33);
        const radius = (0.15 + 0.16 * d) * h;
        const x = u * w;
        const y =
          h * 0.49 + radius * ribbon + b * w * 0.044 * Math.cos(theta * 3 + timeSec * 0.096);
        ctx.fillStyle = i % 3 ? '#b2cdfd' : '#ffd298';
        ctx.globalAlpha = fade * (0.08 + 0.62 * d * d) * Math.sin(u * Math.PI);
        const r = 0.45 + 1.5 * (a + 0.5);
        ctx.fillRect(x, y, r, r);
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    // A reversible flight through inclined dust rings. The page supplies the
    // camera position, so travelling back reaches the same particles and hue.
    const passage =
      route === 'today' && scroll > 0.55 && !still
        ? document.querySelector('.passage-stage')
        : null;
    if (particles && passage instanceof HTMLElement) {
      const bounds = passage.getBoundingClientRect();
      const fade = Math.max(0, 1 - Math.abs(bounds.top) / h);
      if (fade > 0) {
        const flight = Number(passage.style.getPropertyValue('--flight')) || 0;
        const size = Math.max(w, h);
        ctx.fillStyle = 'hsl(' + (196 + flight * 135) + ' 86% 80%)';
        for (let i = 0; i < (w < 700 ? 440 : 1100); i++) {
          const [a, b, c, d] = stars[i];
          const z = (c + flight * 1.6 + timeSec * 0.047) % 1;
          const scale = (0.27 + d * 0.025 + b * 0.015) / (1.35 - z);
          const angle = a * 6.283 + z * 2 + flight + timeSec * 0.049;
          const tilt = 0.3 + z * 1.8;
          const u = Math.cos(angle) * scale * size;
          const v = Math.sin(angle) * scale * size * 0.67;
          const px = w / 2 + u * Math.cos(tilt) - v * Math.sin(tilt);
          const py = h / 2 + u * Math.sin(tilt) + v * Math.cos(tilt);
          const r = 0.67 + 2.1 * z * d;
          ctx.globalAlpha = fade * Math.sin(z * Math.PI) * (0.2 + 0.8 * d * d);
          ctx.fillRect(px, py, r, r);
        }
        ctx.globalAlpha = 1;
      }
    }
    const density = particles * (illustrated ? 1 : horizonView ? 0.13 : 0.29);
    if (horizonView && !natural && scroll < 1) {
      ctx.clearRect(0, 0, w, h);
      return;
    }
    ctx.fillStyle = '#eeeaff';
    for (let i = 0; i < density * (w < 700 ? 460 : stars.length); i++) {
      const [a, b, c, d] = stars[i];
      const z = (c + depth * 0.28 + timeSec * 0.009 * d) % 1;
      const k = 0.65 + z * 1.8;
      const spin = entry * 3 * (1 + d);
      const ax = (a * Math.cos(spin) - b * Math.sin(spin)) * (1 - entry * 0.9);
      const ay = (b * Math.cos(spin) + a * Math.sin(spin)) * (1 - entry * 0.9);
      let px = w * (0.5 + ax * k) + x * 65 * z;
      let py = h * (0.5 + ay * k) + y * 45 * z + Math.sin(timeSec * 0.45 + i) * 5;
      const drift = timeSec * (route === 'rhythm' ? 9 : 2.2) * (0.6 + d);
      py = (((py + drift) % h) + h) % h;
      px += Math.sin(timeSec * 0.18 + i) * 6;
      const rx = px - w * (dx + 0.5),
        ry = py - h * (dy + 0.5);
      const weight = still ? 0 : Math.max(0, 1 - Math.hypot(rx, ry) / 145);
      px += ry * weight * 0.52;
      py -= rx * weight * 0.52;
      const twinkle = 0.56 + 0.44 * Math.sin(timeSec * (1.25 + d * 2) + i * 11);
      ctx.globalAlpha =
        (0.28 + d * 0.71) * Math.sin(z * Math.PI) * twinkle * (illustrated ? 0.85 : 0.5);

      if (d > 0.964 && twinkle > 0.64) {
        ctx.fillStyle = '#a5d7ff';
        ctx.globalAlpha *= 0.28;
        ctx.beginPath();
        ctx.arc(px, py, 3 + 3 * twinkle, 0, 6.29);
        ctx.fill();
        ctx.globalAlpha *= 3.5;
        ctx.fillStyle = '#fff';
      }
      const r = 0.55 + d * d * 1.5;
      ctx.fillRect(px, py, r, r);
      if (d > 0.98) {
        ctx.fillRect(px - 3, py + 0.5, 8, 0.6);
        ctx.fillRect(px + 0.5, py - 3, 0.6, 8);
      }
    }
    ctx.globalAlpha = 1;
    if (!still) refresh();
  }
  window.addEventListener('pointermove', (e) => {
    dx = e.clientX / innerWidth - 0.5;
    dy = e.clientY / innerHeight - 0.5;
  });
  const resize = () => {
    horizon.resize();
    canopy.resize();
    refresh();
  };
  window.addEventListener('resize', resize);
  const observer = new ResizeObserver(resize);
  observer.observe(lake);
  observer.observe(grove);
  for (const id of ['art-earth', 'art-day', 'art-day-tall'])
    document.getElementById(id)?.addEventListener('load', refresh);
  new MutationObserver(resize).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-route']
  });
  media.addEventListener('change', refresh);
  document.addEventListener('visibilitychange', refresh);
  document.addEventListener('universechange', refresh);
  new MutationObserver(refresh).observe(document.documentElement, {
    attributes: true,
    attributeFilter: [
      'data-motion',
      'data-route',
      'data-world',
      'data-theme',
      'data-sky',
      'data-quality',
      'data-particles',
      'data-organic',
      'data-water'
    ]
  });
  new MutationObserver(refresh).observe(sky, { attributes: true, attributeFilter: ['data-hue'] });
  refresh();
  return update;
}
