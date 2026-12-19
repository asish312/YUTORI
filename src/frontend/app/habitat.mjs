import { flight } from '../shared/flight/index.mjs';
import { landscape } from './landscape.mjs';
import { random, glow } from './celestial.mjs';
/** @typedef {CanvasRenderingContext2D} Brush */
/** @typedef {ReturnType<typeof import('../entities/day/index.mjs').groveState>} Grove */
const tau = Math.PI * 2;
/** Coordinates correspond to the intrinsic 16:9 art, before responsive cropping.
 * @param {Brush} c @param {number} t */
function currents(c, t) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  const hue = '#5cceff';
  const falls = [
    [738, 186, 716, 292, 11],
    [782, 178, 756, 279, 7],
    [685, 215, 670, 289, 5]
  ];
  for (const [x, y, x2, y2, r] of falls) {
    c.strokeStyle = hue;
    for (let i = 1; i <= 88; i++) {
      const d = (random(i) + t * (0.54 + 0.25 * random(i + 387))) % 1;
      const dx = (random(i + 361) - 0.5) * r;
      const dy = d * d;
      c.globalAlpha = (0.06 + 0.47 * random(i + 93)) * Math.sin(Math.PI * d);
      c.lineWidth = 0.34 + random(i) * 0.87;
      const px = x + (x2 - x) * d + dx,
        py = y + (y2 - y) * dy;
      c.beginPath();
      c.moveTo(px, py);
      c.lineTo(px + (x2 - x) * 0.045, py + (y2 - y) * 0.095 * d);
      c.stroke();
    }
    c.globalAlpha = 0.36 + 0.14 * Math.sin(3 * t + x);
    glow(c, x2, y2, 19, '#9fe2ffb0');
  }
  // Short crest segments travel out from the far bank and broaden in perspective.
  for (let i = 0; i < 850; i++) {
    const u = random(i + 1),
      phase = random(i + 174) * tau;
    const z = (random(i + 1221) + t * (0.027 + random(i + 573) * 0.027)) % 1;
    const x = 96 + u * 607 + Math.cos(t * 0.8 + phase) * 8 * z - 30 * z * z;
    const y = 324 + z * z * 99 + 1.1 * z * Math.sin(phase + t);
    c.globalAlpha =
      Math.sin(z * Math.PI) *
      (0.08 + 0.46 * random(i + 81)) *
      Math.pow(0.5 + 0.5 * Math.sin(phase + t * 1.65), 2);
    c.fillStyle = u > 0.55 ? hue : '#df7bfa';
    c.fillRect(x, y, (1 + random(i + 213) * 16) * z, 0.4 + z * 0.8);
  }
  c.restore();
}
/** A falling stream accelerates under gravity. Separate jets curve over the
 * cliff, break into spray and widen into reflected ripples below the falls.
 * @param {Brush} c @param {number} t @param {number} w @param {number} h @param {boolean} portrait @param {import('./landscape.mjs').Clock} clock */
function lake(c, t, w, h, portrait, clock) {
  const shore = h * (portrait ? 0.763 : 0.754),
    foot = w * (portrait ? 0.912 : 0.923);
  const top = h * (portrait ? 0.565 : 0.375),
    lip = w * (portrait ? 0.969 : 0.961);
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < (portrait ? 250 : 490); i++) {
    const u = (random(i + 12) + t * (0.49 + 0.24 * random(i + 389))) % 1;
    const z = u * u;
    const drift = (random(i + 712) - 0.5) * w * (portrait ? 0.031 : 0.015);
    const x = foot + (lip - foot) * Math.exp(-4 * u) + drift * (0.6 + 1.22 * u);
    const y = top + (shore - top) * z;
    c.globalAlpha = Math.sin(u * Math.PI) * (0.07 + 0.44 * random(i + 99));
    c.strokeStyle = i % 3 ? '#77c8fd' : '#b5f5ff';
    c.lineWidth = 0.3 + random(i + 63) * 1.5;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x - 1 - (lip - foot) * 0.13 * Math.exp(-4 * u), y + u * (shore - top) * 0.066);
    c.stroke();
  }
  for (let i = 0; i < 65; i++) {
    const u = (random(i + 886) + t * 0.39) % 1;
    c.globalAlpha = (portrait ? 0.068 : 0.16) * Math.sin(u * Math.PI);
    glow(
      c,
      foot + Math.cos(i) * u * w * 0.076,
      shore - (0.025 * u + Math.sin(u * Math.PI) * random(i) * 0.023) * h,
      Math.min(h, w * 0.83) * (0.006 + 0.038 * u),
      '#acdbff'
    );
  }
  c.restore();
  surfaceLight(c, t, w, h, shore, foot, clock);
}
/** @param {Brush} c @param {number} t @param {Grove} state */
function tree(c, t, state) {
  const light = '#ffce8c';
  c.save();
  c.globalCompositeOperation = 'lighter';
  const branches = [
    [413, 167],
    [626, 87],
    [538, 80],
    [337, 185],
    [670, 148],
    [456, 116],
    [552, 45],
    [272, 192]
  ];
  for (let i = 0; i < Math.min(branches.length, state.branches); i++) {
    const [x, y] = branches[i];
    const bend = i % 2 ? 1 : -1;
    glow(c, x, y, 47, light + '45');
    for (let j = 0; j < 80; j++) {
      const u = (j / 80 + t * 0.14 + i * 0.33) % 1;
      const px = 553 + (x - 553) * u * u + Math.sin(u * 6) * 24 * bend;
      const py = 299 + (y - 299) * Math.sin(u * 1.58);
      c.globalAlpha = Math.sin(u * Math.PI) * 0.84;
      c.fillStyle = light;
      c.fillRect(px + random(j) * 4, py + random(j + 22) * 4, 1.3, 1.2);
    }
  }
  for (let i = 0; i < 180; i++) {
    const x = 327 + random(i) * 346,
      y = 176 - (x - 327) * 0.2 + Math.cos(i) * 61 + Math.sin(t * 0.4 + i) * 6;
    c.globalAlpha = 0.45 + 0.42 * Math.sin(t * 1.4 + i);
    glow(c, x, y, 2 + random(i + 631) * 4, light);
    c.fillStyle = 'white';
    c.fillRect(x, y, 1, 1);
  }
  c.restore();
}
/** @param {HTMLDivElement} layer */
export function habitat(layer) {
  const landscapeFrame = landscape();
  let touchX = 0,
    touchY = 0,
    touchTime = -9;
  if (layer.classList.contains('horizon-art'))
    window.addEventListener('pointerdown', (e) => {
      if (
        !(e.target instanceof HTMLCanvasElement) ||
        document.documentElement.dataset.route !== 'today' ||
        scrollY > 30
      )
        return;
      if (
        e.clientY < innerHeight * 0.77 ||
        e.clientX < innerWidth * 0.24 ||
        e.clientX > innerWidth * 0.77
      )
        return;
      touchX = e.clientX;
      touchY = e.clientY;
      touchTime = performance.now() / 1000;
    });
  /** @param {Brush} c @param {number} t @param {number} w @param {number} h */
  function radiate(c, t, w, h) {
    const age = t - touchTime;
    if (age < 0 || age > 3) return;
    c.save();
    for (let i = 0; i < 4; i++) {
      const u = age - i * 0.18;
      if (u < 0) continue;
      c.strokeStyle = 'rgba(229,251,255,' + (1 - age / 3) * 0.54 + ')';
      c.lineWidth = 0.95;
      c.beginPath();
      c.ellipse(touchX, touchY, w * 0.06 * Math.sqrt(u), h * 0.017 * Math.sqrt(u), 0, 0, tau);
      c.stroke();
    }
    c.restore();
  }
  const canvas = document.createElement('canvas');
  canvas.className = 'habitat';
  layer.append(canvas);
  const c = canvas.getContext('2d');
  let w = 0,
    h = 0,
    scale = 1,
    x = 0,
    y = 0;
  function resize() {
    w = layer.clientWidth;
    h = layer.clientHeight;
    if (layer.classList.contains('horizon-art'))
      layer.classList.toggle('portrait-art', w < h * 0.94);
    const style = getComputedStyle(layer);
    scale = Math.max(w / 800, h / 450);
    x = ((w - scale * 800) * parseFloat(style.backgroundPositionX)) / 100;
    y = ((h - scale * 450) * parseFloat(style.backgroundPositionY)) / 100;
    canvas.width = w;
    canvas.height = h;
  }

  /** @param {number} time @param {Grove|undefined} state @param {import('./landscape.mjs').Clock} clock */
  function paint(time, state, clock) {
    if (!c || !w || !h) return;
    const isTree = layer.classList.contains('canopy-art');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, h);
    const prefs = document.documentElement.dataset;
    const flowing = prefs.water !== 'false';
    if (!isTree) {
      if (prefs.sky !== 'cinematic')
        landscapeFrame(c, w, h, time, clock, prefs.organic !== 'false');
      lake(c, flowing ? time : 0, w, h, layer.classList.contains('portrait-art'), clock);
      if (prefs.organic !== 'false') petals(c, time, w, h, false);
      if (flowing && time) radiate(c, time, w, h);
      return;
    }
    c.setTransform(scale, 0, 0, scale, x, y);
    if (flowing) currents(c, time);
    if (prefs.organic !== 'false') petals(c, time, 800, 450, true);
    if (state) tree(c, time, state);
    if (prefs.organic !== 'false') flight(c, 800, 450, time);
  }
  return { resize, paint };
}

/** Reflections use the same projected coordinates as the sky. Broader and more
 * fragmented near the viewer, broken up by the cross-current from the falls.
 * @param {Brush} c @param {number} t @param {number} w @param {number} h
 * @param {number} shore @param {number} foot @param {import('./landscape.mjs').Clock} clock */
function surfaceLight(c, t, w, h, shore, foot, clock) {
  const { sun, moon, daylight } = clock;
  const film = document.documentElement.dataset.sky === 'cinematic';
  const warm = film ? 1 : Math.max(0, 1 - Math.abs(sun.elevation - 2) / 16);
  const solar = film ? 0.5 : sun.x,
    lunar = moon.x;
  const moonlight = clock.illumination * Math.max(0, Math.min(1, moon.up * 4)) * (1 - daylight);
  const light = daylight * 0.59 + warm;
  c.save();
  c.globalCompositeOperation = 'screen';
  for (const [column, color, intensity] of /** @type {const} */ ([
    [solar, '#ffaf56', warm],
    [lunar, '#ace4ff', moonlight],
    [foot, '#5ccfff', 0.6]
  ])) {
    c.save();
    c.translate(column * w, shore);
    c.scale(w * 0.135, h * 0.226);
    c.globalAlpha = intensity * 0.56;
    glow(c, 0, 0, 1, color);
    c.restore();
  }
  c.globalCompositeOperation = 'lighter';
  const economy = document.documentElement.dataset.quality === 'economy';
  for (let i = 0; i < (w < 600 || economy ? 980 : 2300); i++) {
    const seed = random(i + 190),
      z = (seed + t * (0.026 + 0.012 * random(i + 91))) % 1;
    const depth = z * z;
    const a = random(i + 710),
      s = i % 5 === 0 ? solar + (a - 0.5) * 0.22 : i % 5 === 1 ? foot / w + (a - 0.5) * 0.143 : a;
    if (s < 0.21 + 0.115 * depth || s > 1 - 0.247 * depth) continue;
    const phase = random(i + 141) * tau;
    const swell = Math.cos(s * 28 + depth * 17 - t * 1.9) + 0.5 * Math.sin(phase - t * 3);
    const x = s * w + swell * z * 7;
    const y = shore + (h - shore) * depth + z * Math.sin(phase + t * 2) * 1.4;
    const gold = light * Math.exp(-(((s - solar) / (0.033 + 0.077 * depth)) ** 2));
    const cool =
      0.85 * Math.exp(-(((s - foot / w) / 0.041) ** 2)) +
      moonlight * Math.exp(-(((s - lunar) / 0.065) ** 2));
    c.globalAlpha = Math.min(
      1,
      (0.085 + gold + cool) *
        Math.sin(z * Math.PI) *
        Math.pow(0.5 + 0.5 * Math.cos(phase + swell + t * 2.05), 2)
    );
    c.fillStyle = gold > cool ? (warm > 0.2 ? '#ffbe75' : '#def7ff') : '#81cdfa';
    c.fillRect(x, y, (2 + random(i + 75) * w * 0.031) * z, 0.41 + z * 0.92);
  }
  for (let i = 0; i < 10; i++) {
    const u = (t * 0.32 + random(i + 11)) % 1;
    c.strokeStyle = '#a0dbff';
    c.globalAlpha = 0.14 * Math.sin(Math.PI * u);
    c.beginPath();
    c.ellipse(foot, shore + 3, w * 0.078 * u, h * 0.012 * u, 0, 0.1, 3.02);
    c.stroke();
  }
  c.restore();
}
/** Local falling blossom trajectories share a gust; the trunk stays rooted.
 * @param {Brush} c @param {number} t @param {number} w @param {number} h @param {boolean} garden */
function petals(c, t, w, h, garden) {
  const tall = w < h * 0.94,
    wind = Math.sin(0.87 * t) + 0.44 * Math.sin(1.45 * t);
  const prefs = document.documentElement.dataset;
  const count = prefs.particles === 'off' ? 0 : prefs.particles === 'soft' ? 12 : 34;
  for (let i = 0; i < count; i++) {
    const n = random(i + 52),
      u = (random(i + 83) + t * (0.031 + n * 0.038)) % 1;
    const x =
      w *
      ((garden ? 0.46 : 0.014) +
        random(i + 107) * 0.19 +
        0.21 * u +
        wind * 0.021 +
        Math.sin(12 * u + i) * 0.027);
    const y = h * ((tall ? 0.58 : 0.105) + u * (tall ? 0.196 : 0.65));
    const scale = (0.6 + n * n * 2.9) * Math.min(1.25, w / 700 + 0.3);
    c.save();
    c.translate(x, y);
    c.rotate(7 * u + wind * 0.4 + 4 * n);
    c.globalAlpha = Math.sin(Math.PI * u) * 0.86;
    c.scale(scale, scale * (0.15 + 0.85 * Math.abs(Math.cos(t * 1.8 + i))));
    c.beginPath();
    c.moveTo(-1, 0);
    c.quadraticCurveTo(0.1, -0.96, 1, 0.1);
    c.quadraticCurveTo(0.28, 1, -1, 0);
    c.fillStyle = i % 2 ? '#ffbbd1' : '#fff5e8';
    c.fill();
    c.restore();
  }
}
