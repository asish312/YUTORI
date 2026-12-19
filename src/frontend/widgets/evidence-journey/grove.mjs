/** @typedef {CanvasRenderingContext2D} Brush */
/** @typedef {{weight:number,energy?:number,observed:boolean}} Light */
const tau = Math.PI * 2;
const grains = Float32Array.from({ length: 8192 }, (_, i) => {
  const n = Math.sin(i * 78.233 + 82) * 43758.5453;
  return n - Math.floor(n);
});
/** @param {number} i */
export function seed(i) {
  return grains[i & 8191];
}

// Each curve starts at the heartwood and follows a visible limb on the plate.
// Coordinates are relative to the uncropped photograph.
const boughs = [
  [0.5, 0.55, 0.466, 0.434, 0.412, 0.312, 0.265, 0.397],
  [0.5, 0.55, 0.507, 0.375, 0.433, 0.28, 0.385, 0.176],
  [0.5, 0.55, 0.553, 0.382, 0.594, 0.453, 0.686, 0.497],
  [0.5, 0.55, 0.582, 0.293, 0.667, 0.355, 0.79, 0.306],
  [0.5, 0.55, 0.526, 0.29, 0.6, 0.278, 0.586, 0.133],
  [0.5, 0.55, 0.489, 0.731, 0.396, 0.664, 0.32, 0.749],
  [0.5, 0.55, 0.519, 0.723, 0.579, 0.666, 0.665, 0.774]
];
/** @param {number} a @param {number} b @param {number} c @param {number} d @param {number} u */
function curve(a, b, c, d, u) {
  const v = 1 - u;
  return v * v * v * a + 3 * v * v * u * b + 3 * v * u * u * c + u * u * u * d;
}
/** Time of day controls the indirect light, independently of the selected record date.
 * @param {number} hour */
export function grade(hour) {
  const a = ((hour - 12) * tau) / 24;
  const day = (1 + Math.cos(a)) / 2;
  const twilight = Math.pow(Math.sin(a), 8);
  return {
    hue: 32 - 72 * day + 94 * twilight,
    level: 0.56 + 0.32 * day + 0.12 * twilight,
    warm: Math.max(twilight, day * 0.68)
  };
}
/** @param {Brush} c @param {number} x @param {number} y @param {number} r @param {string} color @param {number} alpha */
export function light(c, x, y, r, color, alpha) {
  const glow = c.createRadialGradient(x, y, 0, x, y, r);
  glow.addColorStop(0, color);
  glow.addColorStop(0.13, color + '96');
  glow.addColorStop(0.46, color + '38');
  glow.addColorStop(1, color + '00');
  c.globalAlpha = alpha;
  c.fillStyle = glow;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}
/** @param {Brush} c @param {number} w @param {number} h @param {number} t @param {number} pan @param {number} intensity @param {boolean} tree */
export function air(c, w, h, t, pan, intensity, tree) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  // Wisps behind the ridge. Leave a gap at the trunk.
  for (let j = 0; j < 12; j++) {
    c.save();
    c.translate(
      w * (j % 2 ? 0.82 : 0.18) + w * 0.08 * Math.sin(t * 0.053 + j),
      h * (0.55 + 0.22 * seed(j)) + h * 0.014 * Math.sin(t * 0.2 + j)
    );
    c.scale(1, 0.1 + seed(91 + j) * 0.12);
    light(c, 0, 0, w * 0.29, tree ? '#5485b6' : '#ffbc86', 0.045);
    c.restore();
  }
  const n = (w < 650 ? 350 : 620) * intensity;
  for (let i = 0; i < n; i++) {
    const z = (seed(i + 500) + t * 0.016) % 1;
    const lens = 0.44 / (1.39 - z);
    const phase = seed(i + 1240) * tau;
    const sway = Math.sin(t * 0.43 + phase);
    const x = w * (0.5 + (seed(i) - 0.5) * lens * 3) + lens * (pan * 88 + 25 * sway);
    const y =
      h * (0.5 + (seed(i + 741) - 0.5) * lens * 2.7) + lens * 22 * Math.cos(t * 0.38 + phase);
    const opacity = Math.sin(Math.PI * z) * (0.14 + 0.64 * Math.pow((sway + 1) * 0.5, 4));
    const color = tree && i % 3 ? '#94ddff' : '#ffbe6d';
    if (z > 0.82) light(c, x, y, 12 * lens, color, opacity * 0.33);
    else {
      c.globalAlpha = opacity;
      c.fillStyle = color;
      c.fillRect(x, y, 2.5 * lens, 2.5 * lens);
    }
  }
  c.restore();
}
/** @param {Brush} c @param {number} w @param {number} h @param {number} t @param {number} intensity @param {number} power @param {number} warm @param {number} selected @param {Light[]} moments @param {number} flash */
export function branches(c, w, h, t, intensity, power, warm, selected, moments, flash) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  const amber = warm > 0.55 ? '#ff9947' : '#ffc579',
    blue = '#59cfff';
  const pulse = 0.85 + 0.12 * Math.sin(t * 0.88);
  light(c, w * 0.5, h * 0.551, h * 0.118, amber, (0.23 + 0.31 * power + 0.25 * flash) * pulse);
  light(c, w * 0.5, h * 0.55, h * 0.037, '#ffdf89', 0.45 + 0.5 * power);
  const density = (innerWidth < 700 ? 0.54 : 1) * intensity;
  // Two winding currents rise from the foreground to the roots. The virtual
  // lens shortens the trails and tightens the turbulent spread at depth.
  for (let j = 0; j < density * 1200; j++) {
    const side = j % 2 ? 1 : -1;
    const u = (seed(j) + t * (0.037 + seed(j + 341) * 0.04)) % 1;
    const depth = 1 / (0.55 + u);
    const phase = seed(j + 231) * tau;
    const yaw = phase + u * 9 + t * 0.31;
    const fog = seed(j + 310) ** 3 * 0.044;
    const x =
      w * 0.5 +
      h *
        depth *
        (side * (0.024 + 0.122 * (1 - u) + 0.02 * Math.sin(u * 7 + side)) + fog * Math.sin(yaw));
    const y = h * (0.56 + 0.28 * (1 - u) ** 1.45 + fog * depth * Math.cos(yaw));
    const strength =
      Math.sin(Math.PI * u) ** 0.64 * (0.45 + 0.53 * Math.sin(phase + t * 1.62) ** 4);
    const color = j % 4 ? amber : '#ff682f';
    if (j % 13 === 0) light(c, x, y, 15 * depth, color, strength * 0.62);
    c.fillStyle = j % 7 ? color : '#fff6d9';
    c.globalAlpha = strength;
    const size = (0.56 + seed(j + 123) ** 3 * 1.7) * depth;
    c.fillRect(x, y, size, size);
  }
  boughs.forEach(([x0, y0, x1, y1, x2, y2, x3, y3], i) => {
    const m = moments[i];
    const energy = m?.energy ?? (i >= 5 ? power * 0.45 : 0);
    const focus = selected === i;
    const count = Math.floor(density * (173 + 580 * energy + (focus ? 210 : 0) + flash * 125));
    for (let j = 0; j < count; j++) {
      const k = 719 * i + j;
      const u = (seed(k) + t * (0.027 + seed(k + 785) * 0.044)) % 1;
      const a = seed(k + 382) * tau;
      const flutter = Math.sin(a + t * 1.28 + u * 7);
      const width = h * (0.001 + 0.028 * Math.pow(seed(k + 113), 3) + u ** 4 * 0.043);
      const x =
        curve(x0, x1, x2, x3, u) * w +
        width * (Math.sin(a + t * 0.26) + 0.52 * flutter) +
        h * 0.009 * Math.sin(u * 11 + i);
      const y = curve(y0, y1, y2, y3, u) * h + width * (Math.cos(a + t * 0.42) + 0.56 * flutter);
      const fire = seed(k + 52) < warm * 0.71 ? '#ff5728' : amber;
      const wave = Math.sin(t * 0.094 + u * 3 - i * 0.3);
      const color =
        i > 4 || u < 0.25 || seed(k + 391) < warm * 0.65 + wave * 0.31
          ? fire
          : wave < -0.52
            ? '#ae8bff'
            : blue;
      const softness = Math.sin(u * Math.PI) ** 0.46;
      const glow = (0.42 + 0.57 * ((1 + flutter) * 0.5) ** 3) * softness;
      const size = (0.98 + 1.85 * seed(k + 813) ** 4) * (focus ? 1.28 : 1);
      if (j % 19 === 1) light(c, x, y, 13 * size, color, glow * 0.56);
      c.fillStyle = j % 5 ? color : '#fff0cf';
      c.globalAlpha = glow;
      c.fillRect(x, y, size, size);
      // A short exposure along a ray toward the heart after an accepted save.
      if (flash > 0 && j % 6 === 0) {
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + (w * 0.5 - x) * flash * 0.055, y + (h * 0.55 - y) * flash * 0.055);
        c.globalAlpha = flash * glow;
        c.strokeStyle = color;
        c.lineWidth = size * 0.7;
        c.stroke();
      }
    }
  });
  c.restore();
}
/** @param {number} i @param {number} w @param {number} h */
export function bud(i, w, h) {
  const path = boughs[i];
  return { x: Math.min(w - 38, Math.max(38, w * 0.5 + (path[6] - 0.5) * w)), y: h * path[7] };
}
/** @param {Brush} c @param {number} x @param {number} y @param {Light} m @param {number} t @param {boolean} active @param {number} i @param {number} intensity */
export function firefly(c, x, y, m, t, active, i, intensity) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  const color = i % 2 ? '#91eaff' : '#ffb259';
  const rise = 0.82 + 0.17 * Math.cos(t * 1.27 + i);
  const size = (active ? 48 : 24 + 17 * (m.energy ?? 0)) * rise;
  light(c, x, y, size, color, m.observed || active ? 0.55 : 0.28);
  light(c, x, y, size * 0.21, color, 0.88);
  light(c, x, y, 3.7, '#fff8e8', 1);
  for (let j = 0; j < intensity * (active ? 130 : 18 + 48 * m.weight); j++) {
    const a = seed(j + i * 50) * tau + t * 0.17;
    const r = size * (0.07 + seed(j + 29) ** 2);
    c.globalAlpha = 0.6 * (0.6 + 0.4 * Math.sin(t + j));
    c.fillStyle = color;
    c.fillRect(
      x + r * Math.cos(a),
      y + 0.58 * r * Math.sin(a) + 3 * Math.sin(t * 0.6 + j),
      1.18,
      1.18
    );
  }
  c.restore();
}

// Reflected flecks follow the river's centre line in the original plate.
const river = [
  [987, 526],
  [947, 546],
  [1048, 570],
  [1103, 584],
  [1030, 610],
  [1085, 632],
  [1210, 649],
  [1260, 662],
  [1193, 682],
  [1100, 707],
  [1183, 722],
  [1361, 750],
  [1515, 792],
  [1550, 824],
  [1440, 880],
  [1411, 903],
  [1460, 941]
];
/** @param {Brush} c @param {number} w @param {number} h @param {number} t @param {number} density @param {number} power @param {boolean} water @param {boolean} petals */
export function valleyLight(c, w, h, t, density, power, water, petals) {
  const scale = Math.max(w / 1672, h / 941);
  c.save();
  c.translate((w - 1672 * scale) * 0.54, (h - 941 * scale) * 0.5);
  c.scale(scale, scale);
  c.globalCompositeOperation = 'lighter';
  if (water) {
    c.fillStyle = '#ffd897';
    for (let i = 0; i < density * (420 + power * 550); i++) {
      const u = ((seed(i) + t * 0.006) % 1) * (river.length - 1);
      const k = Math.floor(u),
        f = u - k;
      const [x, y] = river[k],
        [nx, ny] = river[k + 1];
      c.globalAlpha = 0.62 * Math.pow((1 + Math.sin(i + 3 * t)) * 0.5, 4);
      c.fillRect(
        x + f * (nx - x) + (seed(i + 412) - 0.5) * (10 + u * 2),
        y + f * (ny - y),
        0.8 + seed(i + 241) * 7,
        1
      );
    }
  }
  if (petals) {
    c.fillStyle = '#ff94a2';
    for (let i = 0; i < density * (105 + power * 160); i++) {
      const u = (seed(i) + t * (0.021 + 0.048 * seed(i + 123))) % 1;
      const a = seed(i + 511) * tau + t * 1.3;
      const x = 80 + seed(i + 80) * 620 + u * 490 + 22 * Math.sin(a);
      const y = 152 + seed(i + 128) * 260 + u * u * 285 + 24 * Math.sin(a * 0.46);
      c.globalAlpha = 0.68 * Math.sin(Math.PI * u);
      c.beginPath();
      c.ellipse(x, y, 1 + seed(i + 780) * 3.4, 0.4 + Math.abs(Math.cos(a)), a, 0, tau);
      c.fill();
    }
  }
  c.restore();
}
