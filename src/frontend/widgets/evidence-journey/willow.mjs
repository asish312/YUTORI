import { seed, light } from './grove.mjs';
/** @param {HTMLCanvasElement} canvas @param {number} recorded */
export function livingTree(canvas, recorded) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const c = ctx;
  const { sin, cos } = Math;
  let gaze = 0,
    yaw = 0,
    frame = 0,
    last = -100,
    visible = false;
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const html = document.documentElement;
  // Branch coordinates in a 1000-unit vertical frustum. Child joints inherit the parent's displacement.
  const joints = [{ x: 0, y: 0, z: 0, r: 50, parent: 0, flex: 0, u: 0, v: 0 }];
  /** @param {number} parent @param {number} x @param {number} y @param {number} z @param {number} r @param {number} flex */
  function joint(parent, x, y, z, r, flex) {
    return joints.push({ parent, x, y, z, r, flex, u: 0, v: 0 }) - 1;
  }
  const base = joint(0, -52, -106, 0, 41, 0);
  const fork = joint(base, 4, -218, 0, 30, 0.6);
  const crown = joint(fork, -9, -354, 0, 23, 1);
  /** @type {number[]} */
  const tips = [];
  /** @param {number} p @param {number} angle @param {number} length @param {number} depth @param {number} bearing */
  function grow(p, angle, length, depth, bearing) {
    const a = joints[p],
      n = joints.length;
    const x = length * cos(angle) * cos(bearing),
      z = length * cos(angle) * sin(bearing),
      y = length * sin(angle);
    const mid = joint(
      p,
      a.x + x * 0.51,
      a.y + y * 0.39 + 9,
      a.z + z * 0.4,
      depth * depth * 0.86 + 1,
      5 - depth
    );
    const end = joint(mid, a.x + x, a.y + y, a.z + z, depth * depth * 0.53 + 0.6, 6 - depth);
    if (depth === 1) {
      tips.push(end);
      return;
    }
    for (let i = -1; i <= 1; i++)
      grow(
        end,
        angle + i * 0.64 + seed(n + i) * 0.46 - 0.24,
        length * (0.49 + seed(n + i + 883) * 0.28),
        depth - 1,
        bearing + i * 0.62
      );
  }
  grow(fork, -0.83, 175, 4, -0.18);
  grow(crown, -0.34, 215, 4, 0.37);
  grow(crown, -1.25, 166, 4, -0.5);
  grow(crown, -2.82, 159, 4, 0.15);
  grow(fork, -2.31, 180, 3, 0.6);
  for (let i = 0; i < 12; i++) {
    const x = 220 * cos(i * 2.4);
    const p = joint(base, x * 0.35, -12, i * 3, 15, 0);
    joint(p, x, 46 + 30 * sin(i), i * 3, 1, 0);
  }
  tips.sort((a, b) => joints[a].z - joints[b].z);
  function paint() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(1.6, devicePixelRatio);
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    const prefs = html.dataset;
    const still = media.matches || prefs.motion === 'false';
    const t = still ? 0 : performance.now() * 0.001;
    const wind = prefs.organic === 'false' ? 0 : t;
    yaw = still ? 0 : yaw * 0.94 + gaze * 0.06;
    const angle = yaw * 0.19 + 0.047 * sin(t * 0.32);
    const s = Math.min(h / 990, w / 1020),
      ox = w * 0.095,
      oy = h * (w < h * 0.94 ? 0.72 : 0.75);
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, w, h);
    c.save();
    c.translate(ox, oy);
    c.scale(s, s);
    c.lineCap = 'round';
    light(c, 29, -350, 364, '#c24bff', 0.27);
    c.globalAlpha = 1;
    for (const [i, j] of joints.entries()) {
      const k = 1000 / (1000 - j.z * cos(angle) + j.x * sin(angle));
      const p = joints[j.parent];
      j.u =
        (j.x * cos(angle) + j.z * sin(angle)) * k +
        j.flex * (sin(wind * 1.25 + j.y * 0.006) + sin(wind * 0.83 + j.z * 0.02));
      j.v = j.y * k + j.flex * 0.7 * cos(wind + j.x * 0.019);
      if (!i) continue;
      // Draw tapered wood with continuous cambium strands along each limb.
      const thick = j.r > 4,
        n = thick ? 38 : 5;
      const radius = Math.min(j.r * 1.8, p.r);
      const root = i > joints.length - 25;
      const dx = j.u - p.u,
        dy = j.v - p.v,
        span = Math.hypot(dx, dy) || 1;
      const nx = -dy / span,
        ny = dx / span;
      for (let m = 0; m < n; m++) {
        const f = (m / n) * 2 - 1;
        const bend = sin(i * 3.7) * span * 0.14;
        const tip = root && j.r === 1 ? 0 : j.r;
        const ridge = f * radius;
        const offset = f * tip;
        const highlight = seed(i * 47 + m);
        c.lineWidth = 1 + (4 * radius) / n;
        c.strokeStyle =
          highlight > 0.94 && f > 0.25
            ? '#ed995c'
            : highlight > 0.83
              ? '#613334'
              : highlight > 0.59
                ? '#3d1f27'
                : highlight > 0.23
                  ? '#211323'
                  : '#100e19';
        c.beginPath();
        c.moveTo(p.u + nx * ridge, p.v + ny * ridge);
        c.bezierCurveTo(
          p.u + dx * 0.38 + nx * (ridge + bend),
          p.v + dy * 0.38 + ny * (ridge + bend),
          j.u - dx * 0.42 + nx * (offset - bend),
          j.v - dy * 0.42 + ny * (offset - bend),
          j.u + nx * offset,
          j.v + ny * offset
        );
        c.stroke();
      }
    }
    const hue = 326 + 42 * sin(t * 0.087);
    const palette = Array.from(
      { length: 10 },
      (_, i) => 'hsl(' + (hue + i * 5 - 23) + ' 90% ' + (21 + i * 7) + '%)'
    );
    for (const [index, id] of tips.entries()) {
      const j = joints[id],
        x = j.u,
        y = j.v;
      const n = index * 47;
      light(c, x, y, 64, '#fa60d9', 0.17);
      c.globalAlpha = 0.94;
      for (let l = 0; l < 62; l++) {
        const u = seed(n + l),
          a = l * 2.4 + index;
        const dx = 53 * u * cos(a),
          dy = 36 * u * sin(a);
        c.fillStyle = palette[Math.floor(7 * seed(n + l + 119) + (j.z > 0 ? 2 : 0))];
        c.beginPath();
        c.ellipse(
          x + dx + sin(wind * 2 + a) * 2,
          y + dy,
          2 + 3 * u,
          1.2 + u * 1.5,
          a + sin(wind * 1.6 + x * 0.02) * 0.53,
          0,
          6.29
        );
        c.fill();
      }
      if (index % 2) continue;
      const len = 70 + seed(id) * 165;
      c.fillStyle = index % 2 ? '#ffccf3' : '#a5faff';
      for (let l = 0; l < len; l += 4) {
        const dx =
          l * 0.082 * sin(wind * 1.4 - l * 0.019 + x * 0.012) + l * 0.04 * sin(wind * 0.81);
        c.globalAlpha = 0.24 + seed(n + l) * 0.7;
        c.fillRect(x + dx, y + l, 1.6 + seed(l + n) * 1.8, 3);
      }
      if (index % 12 === 0) {
        const u =
          x +
          len * 0.082 * sin(wind * 1.4 - len * 0.019 + x * 0.012) +
          len * 0.04 * sin(wind * 0.81);
        light(c, u, y + len, 41, '#ff942f', 0.86);
        light(c, u, y + len, 14, '#fff6a7', 1);
        c.fillStyle = '#fffad4';
        c.beginPath();
        c.ellipse(u, y + len, 3.5, 8, 0, 0, 6.29);
        c.fill();
      }
    }
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 460; i++) {
      const f = i / 460,
        a = f * 14 + wind * 0.48;
      const x = sin(a) * (84 - 41 * f) - 38 * sin(f * 6),
        y = -380 * f;
      c.globalAlpha = 0.32 + 0.58 * seed(i);
      c.fillStyle = '#ffad47';
      c.fillRect(x + seed(i) * 9, y, 2, 2);
      if (i % 46 === 0) light(c, x, y, 27, '#ff9138', 0.7);
    }
    c.restore();
    c.globalCompositeOperation = 'lighter';
    light(c, w * 0.5, h * 0.717, w * 0.09, '#ff9948', 0.48 + 0.16 * sin(t * 0.72));
    const water = prefs.water === 'false' ? 0 : t;
    for (let i = 0; i < 740; i++) {
      const d = seed(i),
        phase = water * (0.7 + seed(i + 122)) + i;
      c.globalAlpha = 0.07 + 0.28 * Math.pow(sin(phase), 6);
      c.fillStyle = i % 3 ? '#ffa164' : '#8edefc';
      c.fillRect(
        w * (0.5 + (seed(i + 51) - 0.5) * (0.13 + d * 0.35)) + 5 * sin(phase),
        h * (0.755 + 0.245 * d) + 2 * cos(phase),
        2 + 16 * d,
        1
      );
    }
    for (let i = 0; i < 350; i++) {
      const f = (seed(i) + water * (0.4 + 0.17 * seed(i + 90))) % 1;
      c.globalAlpha = sin(f * Math.PI) * 0.38;
      c.fillStyle = '#acffff';
      c.fillRect(
        w * ((w < h * 0.94 ? 0.912 : 0.925) + 0.036 * Math.exp(-4 * f) + 0.019 * sin(i)),
        h * (w < h * 0.94 ? 0.565 + 0.198 * f * f : 0.38 + 0.37 * f * f),
        1,
        2 + 11 * f
      );
    }
    if (prefs.particles !== 'off')
      for (let i = 0; i < 105 + Math.min(40, recorded * 5); i++) {
        const f = (seed(i) + wind * 0.036) % 1;
        const x = w * (0.04 + f * 0.61) + 23 * sin(i + t),
          y = h * (0.16 + seed(i + 51) * 0.42 + f * 0.32) + 16 * cos(t + i);
        light(
          c,
          x,
          y,
          3 + 10 * seed(i + 30),
          i % 2 ? '#ffb444' : '#ff83dc',
          sin(Math.PI * f) * 0.89
        );
      }
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
  }
  function tick(now = 0) {
    cancelAnimationFrame(frame);
    if (!canvas.isConnected) {
      removed.disconnect();
      observer.disconnect();
      changes.disconnect();
      size.disconnect();
      media.removeEventListener('change', refresh);
      document.removeEventListener('visibilitychange', refresh);
      return;
    }
    if (!visible || document.hidden || html.hasAttribute('data-universe-open')) return;
    if (!now || now - last >= (html.dataset.quality === 'economy' ? 65 : 32)) {
      paint();
      last = now;
    }
    if (!media.matches && html.dataset.motion !== 'false') frame = requestAnimationFrame(tick);
  }
  function refresh() {
    tick();
  }
  canvas.addEventListener('pointermove', (e) => {
    gaze = e.clientX / canvas.clientWidth - 0.5;
  });
  const observer = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    refresh();
  });
  const changes = new MutationObserver(refresh);
  const size = new ResizeObserver(refresh);
  const removed = new MutationObserver(() => {
    if (!canvas.isConnected) refresh();
  });
  removed.observe(document.body, { childList: true, subtree: true });
  size.observe(canvas);
  observer.observe(canvas);
  changes.observe(html, {
    attributes: true,
    attributeFilter: [
      'data-motion',
      'data-water',
      'data-organic',
      'data-universe-open',
      'data-particles'
    ]
  });
  media.addEventListener('change', refresh);
  document.addEventListener('visibilitychange', refresh);
}
