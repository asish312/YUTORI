import { mist } from './mist.mjs';
import { flight } from '../../shared/flight/index.mjs';
import { light, seed } from './grove.mjs';
import { visions } from './vision.mjs';

/** @typedef {CanvasRenderingContext2D} Brush */
const { sin, cos, PI } = Math;
const tau = PI * 2;
// Coordinates are in the 960 x 540 canopy composition. Each cluster is
// rooted on a limb. Chains lag behind their parent in a passing gust.
const blooms = [
  [313, 205, 33, 36],
  [364, 227, 25, 72],
  [305, 249, 14, 64],
  [422, 269, 56, 62],
  [487, 164, 51, 54],
  [544, 144, 45, 52],
  [540, 235, 29, 65],
  [583, 226, 26, 42],
  [753, 190, 59, 67],
  [805, 151, 21, 41],
  [851, 105, 31, 52],
  [727, 74, 54, 46],
  [623, 177, 22, 32],
  [434, 131, 49, 22],
  [584, 125, 72, 29],
  [657, 62, 41, 25]
];
const colours = Array.from({ length: 120 }, (_, h) =>
  Array.from({ length: 14 }, (_, v) => 'hsl(' + h * 3 + ' 77% ' + (48 + v * 3) + '%)')
);
/** @param {Brush} c @param {number} t @param {number} count @param {number} density @param {boolean} economy */
function flowering(c, t, count, density, economy) {
  c.save();
  const transform = c.getTransform();
  const gust = sin(t * 0.74) + 0.52 * sin(t * 1.86);
  const phase = sin(t * 0.1) * 29;
  for (const [i, [x, y, width, drop]] of blooms.entries()) {
    if (
      (x + width) * transform.a + transform.e < 0 ||
      (x - width) * transform.a + transform.e > c.canvas.width
    )
      continue;
    const wind = gust + 1.7 * sin(t * 1.14 - x * 0.019);
    const hue = (i % 4 === 1 ? 195 : 295) + phase + 20 * sin(i);
    c.globalCompositeOperation = 'lighter';
    light(
      c,
      x,
      y,
      drop * 1.35,
      i % 4 === 1 ? '#33cbfe' : '#ce54ff',
      0.05 + 0.065 * (1 + sin(i + t * 0.6))
    );
    c.globalCompositeOperation = 'source-over';
    for (let j = 0; j < (economy ? 5 : 9); j++) {
      const k = i * 500 + j * 28;
      const sx = x + width * (seed(k + 32) - 0.5),
        sy = y - 9 * seed(k + 10);
      const length = drop * (0.38 + 0.68 * seed(k + 14));
      const tilt = cos(t * 0.84 + sx * 0.022);
      c.strokeStyle = 'rgba(141,127,203,.31)';
      c.lineWidth = 0.45;
      c.globalAlpha = 0.7;
      c.beginPath();
      c.moveTo(sx, sy);
      for (let n = 1; n <= 12; n++) {
        const f = n / 12;
        const bend = length * f * f * 0.042 * (wind + sin(t * 2 - f * 2 + sx * 0.15));
        const u = sx + bend + f * tilt * 2,
          v = sy + length * f - (bend * bend) / (2 * length);
        c.lineTo(u, v);
      }
      c.stroke();
      for (let n = 0; n < 16; n++) {
        const f = n / 16,
          theta = n * 2.4 + tilt + sin(t * 1.7 + f * 3 + sx);
        const bend = length * f * f * 0.042 * (wind + sin(t * 2 - f * 2 + sx * 0.15));
        const size = (1.45 - 0.91 * f) * (0.6 + seed(k + n));
        const spec = Math.max(0, cos(t * 1.33 - 5 * f + j));
        c.fillStyle = colours[Math.round((hue + 22 * cos(theta)) / 3) % 120][Math.round(spec * 13)];
        c.globalAlpha = 0.37 + 0.46 * seed(k + 19 + n);
        c.beginPath();
        c.ellipse(
          sx + bend + f * tilt * 2 + size * cos(theta),
          sy + length * f - (bend * bend) / (2 * length),
          0.34 + size * 0.36,
          size,
          cos(theta) * 0.81,
          0,
          tau
        );
        c.fill();
      }
    }
  }
  c.globalCompositeOperation = 'lighter';
  // A pulse follows the actual course of the trunk on the island.
  for (const [x, y, offset] of [
    [673, 340, 0],
    [692, 301, 1],
    [662, 249, 2],
    [604, 206, 3],
    [552, 182, 4]
  ]) {
    light(
      c,
      x,
      y,
      35,
      '#ffad54',
      (0.07 + 0.014 * Math.min(count, 8)) * (1 + cos(t * 1.34 - offset))
    );
  }
  for (let i = 0; i < density * 86; i++) {
    const [sx, sy] = blooms[i % blooms.length];
    const f = (seed(i + 632) + t * (0.025 + seed(i) * 0.036)) % 1;
    const z = seed(i + 442);
    const x = sx + f * (-110 + seed(i + 934) * 165) + 13 * sin(t * 0.75 + i + f * 5);
    const y = sy + f * (380 - sy) + 4 * cos(t + i);
    const r = 0.55 + z * z * 1.6;
    c.globalAlpha = sin(f * PI) * 0.75;
    c.fillStyle = i % 3 ? '#ffc8ff' : '#aadfff';
    c.beginPath();
    c.ellipse(x, y, r, 0.22 + r * Math.abs(0.52 * sin(i + t * 2.3)), i + t * 0.87, 0, tau);
    c.fill();
  }
  c.restore();
}
/** @param {Brush} c @param {number} t */
function cascade(c, t) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (const [x, y, X, Y, width] of [
    [880, 222, 858, 358, 13],
    [935, 213, 917, 294, 6],
    [818, 257, 802, 345, 6]
  ]) {
    for (let i = 0; i < 145; i++) {
      const u = (seed(i + 27) + t * (0.42 + seed(i) * 0.18)) % 1;
      const dx = (seed(i + 172) - 0.5) * width;
      const px = x + (X - x) * u + dx * (0.54 + u),
        py = y + (Y - y) * u * u;
      c.globalAlpha = sin(PI * u) * (0.05 + 0.23 * seed(i + 615));
      c.strokeStyle = i % 3 ? '#93ddfc' : '#c6f9ff';
      c.lineWidth = 0.36 + seed(i + 239) * 0.83;
      c.beginPath();
      c.moveTo(px, py);
      c.lineTo(px + (X - x) * 0.038, py + (Y - y) * 0.076 * u);
      c.stroke();
    }
    for (let i = 0; i < 40; i++) {
      const f = (seed(i + 91) + t * 0.28) % 1;
      light(
        c,
        X + (seed(i) * 2 - 1) * f * 49,
        Y - 31 * f,
        7 + 28 * f,
        '#7dccff',
        0.048 * sin(f * PI)
      );
    }
  }
  c.restore();
}
// Compute a rough water surface in perspective. Reflection rays sample
// above the opposite bank, with short and long waves travelling independently.
/** @param {HTMLImageElement} image */
function lake(image) {
  const env = document.createElement('canvas');
  env.width = 960;
  env.height = 540;
  const g = env.getContext('2d');
  if (!g) return;
  g.drawImage(image, 0, 0, 960, 540);
  const source = g.getImageData(0, 0, 960, 540).data;
  const pool = document.createElement('canvas');
  pool.width = 640;
  pool.height = 108;
  const p = pool.getContext('2d');
  if (!p) return;
  const data = p.createImageData(640, 108);
  const wave = Float32Array.from({ length: 4096 }, (_, i) => sin((tau * i) / 4096));
  /** @param {Brush} c @param {number} t */
  return (c, t) => {
    for (let row = 0; row < 108; row++) {
      const d = row / 108;
      const z = 1 / (0.35 + d),
        y = 390 + row * 1.37;
      const a = 16613 * z + t * 1170,
        b = 7864 * z - t * 903,
        h = 17115 * z + t * 701;
      for (let i = 0; i < 640; i++) {
        const x = i * 1.5;
        const grad =
          wave[(a + i * 15 + 432 * wave[(i * 67 + h) & 4095]) & 4095] +
          0.75 * wave[(b - i * 53) & 4095] +
          0.32 * wave[(h + i * 129) & 4095];
        const rx = Math.max(0, Math.round(x + grad * (2 + 5 * d)));
        const ry = Math.round(389 - (y - 390) * 1.24 + grad * (15 + 37 * d));
        const from = (Math.max(0, Math.min(388, ry)) * 960 + Math.min(959, rx)) * 4;
        const dest = (row * 640 + i) * 4;
        const gain = 0.69 + grad * grad * 0.31;
        data.data[dest] = source[from] * gain;
        data.data[dest + 1] = source[from + 1] * gain;
        data.data[dest + 2] = source[from + 2] * gain + 7;
        data.data[dest + 3] =
          Math.min(1, d * 14, (1 - d) * 6) *
          Math.max(0, Math.min(1, (Math.min(x, 960 - x) - d * 250) / 64)) *
          105;
      }
    }
    p.putImageData(data, 0, 0);
    c.drawImage(pool, 0, 390, 960, 148);
  };
}
/** @param {Brush} c @param {number} x @param {number} y @param {number} t @param {number} scale */
function lily(c, x, y, t, scale) {
  c.save();
  c.translate(x, y + 1.6 * sin(t));
  c.scale(scale, scale);
  for (let i = 0; i < 3; i++) {
    const f = (i / 3 + t * 0.135) % 1;
    c.strokeStyle = '#9cdeff';
    c.lineWidth = 0.5;
    c.globalAlpha = (1 - f) * 0.45;
    c.beginPath();
    c.ellipse(0, 0, 13 + 53 * f, 2 + 7 * f, 0, 0, tau);
    c.stroke();
  }
  c.globalCompositeOperation = 'lighter';
  light(c, 0, -7, 39, '#578afa', 0.54);
  for (let n = 0; n < 12; n++) {
    const a = n * 2.4 + 0.11 * sin(t * 0.48),
      z = sin(a),
      r = 21 - n * 0.87;
    const dx = r * cos(a),
      dy = -9 - n * 0.99 + z * 7 + sin(t * 0.53 + n) * 1.2;
    const color = c.createLinearGradient(0, 0, dx, dy);
    color.addColorStop(0, '#29c9ff');
    color.addColorStop(0.64, '#7441dd');
    color.addColorStop(1, '#ffe4ff');
    c.fillStyle = color;
    c.globalAlpha = 0.57 + 0.2 * z;
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(dx * 0.42 - 8, dy * 0.58, dx, dy);
    c.quadraticCurveTo(dx * 0.6 + 7, dy * 0.42, 0, 0);
    c.fill();
  }
  light(c, 0, -5, 13, '#ffdea2', 0.96);
  c.restore();
}

/** @param {HTMLCanvasElement} canvas @param {HTMLElement} stage @param {number} count */
export function livingTree(canvas, stage, count) {
  const c = canvas.getContext('2d');
  const html = document.documentElement;
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0,
    last = -100,
    visible = false,
    scene = -1;
  const vision = visions(canvas, refresh);
  const image = new Image();
  /** @type {ReturnType<typeof lake>} */
  let surface;
  const host = () => canvas.parentElement;
  function refresh() {
    tick(0);
  }
  /** @param {number} now */
  function tick(now) {
    cancelAnimationFrame(frame);
    if (!canvas.isConnected) {
      vision.dispose();
      size.disconnect();
      removed.disconnect();
      observer.disconnect();
      changes.disconnect();
      media.removeEventListener('change', refresh);
      document.removeEventListener('visibilitychange', refresh);
      return;
    }
    if (!visible || document.hidden || html.hasAttribute('data-universe-open') || !c) return;
    const prefs = html.dataset;
    const still = media.matches || prefs.motion === 'false';
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    const economy = prefs.quality === 'economy' || (prefs.quality === 'auto' && w < 650);
    if (!still) frame = requestAnimationFrame(tick);
    if (!w || !h || (now && now - last < (economy ? 48 : 32))) return;
    last = now || performance.now();
    const t = still ? 0 : last * 0.001;
    const density = prefs.particles === 'off' ? 0 : prefs.particles === 'soft' ? 0.32 : 1;
    const ratio = Math.min(devicePixelRatio, economy ? 1.2 : 1.6, 2200 / w);
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, w, h);
    if (scene !== -1) {
      c.fillStyle = '#010308';
      c.fillRect(0, 0, w, h);
      vision.paint(c, w, h, last, still, density, 0);
      return;
    }
    const width = Math.max(w, (h * 960) / 540);
    const left = (w - width) * 0.68;
    c.save();
    c.translate(left, 0);
    c.scale(width / 960, h / 540);
    if (prefs.water !== 'false') {
      surface?.(c, t);
      cascade(c, t);
    }
    if (prefs.organic !== 'false') {
      c.save();
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      flight(c, w, h, t);
      c.restore();
      flowering(c, t, count, density, economy);
    }
    if (prefs.water !== 'false') mist(c, 960, 384, 69, t, 0.16);
    c.restore();
    const sun = Math.max(w * 0.135, left + width * 0.398);
    c.save();
    c.globalCompositeOperation = 'lighter';
    light(c, sun, h * 0.668, h * 0.064, '#ff9973', 0.36 + 0.1 * sin(t));
    light(c, sun, h * 0.668, h * 0.013, '#fff0af', 0.86);
    const stars = [
      [0, 0],
      [-0.35, -0.16],
      [-0.66, 0.11],
      [-0.82, 0.56],
      [-0.22, 0.75],
      [0.29, 0.48],
      [0.46, -0.03]
    ];
    for (const [i, [x, y]] of stars.entries()) {
      const r = Math.min(w, h) * 0.089;
      const u = w * 0.19 + r * x,
        v = h * 0.25 + r * y;
      light(c, u, v, i ? 6 : 17, '#addbff', 0.67 + 0.3 * sin(t * 1.03 + i));
      c.fillStyle = 'white';
      c.fillRect(u, v, 1.3, 1.3);
    }
    c.restore();
    lily(
      c,
      w * 0.438,
      h * 0.895,
      prefs.water === 'false' ? 0 : t,
      Math.max(0.8, Math.min(1.6, h / 640))
    );
  }
  const observer = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    refresh();
  });
  const size = new ResizeObserver(() => {
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      width = Math.max(w, (h * 960) / 540);
    host()?.style.setProperty('--sun-x', Math.max(w * 0.135, w * 0.68 - width * 0.282) + 'px');
    refresh();
  });
  const changes = new MutationObserver(refresh);
  const removed = new MutationObserver(() => {
    if (!canvas.isConnected) refresh();
  });
  removed.observe(document.body, { childList: true, subtree: true });
  changes.observe(html, {
    attributes: true,
    attributeFilter: [
      'data-motion',
      'data-water',
      'data-organic',
      'data-universe-open',
      'data-particles',
      'data-quality'
    ]
  });
  image.onload = () => {
    if (canvas.isConnected) {
      surface = lake(image);
      refresh();
    }
  };
  requestAnimationFrame(() => {
    if (!canvas.isConnected) return refresh();
    const url = getComputedStyle(stage).backgroundImage;
    if (url.startsWith('url("')) image.src = url.slice(5, -2);
  });
  size.observe(canvas);
  observer.observe(canvas);
  media.addEventListener('change', refresh);
  document.addEventListener('visibilitychange', refresh);
  /** @param {number} i */
  return (i) => {
    scene = i;
    host()?.toggleAttribute('data-sky-open', i >= 0);
    if (i >= 0) vision.select(i);
    refresh();
  };
}
