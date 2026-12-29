/** @typedef {CanvasRenderingContext2D} Brush */
const tau = 2 * Math.PI;
/** @param {number} i */
export function random(i) {
  const n = Math.sin(i * 67.946 + 32) * 43758.545;
  return n - Math.floor(n);
}
/** @param {Brush} c @param {number} x @param {number} y @param {number} r @param {string} color */
export function glow(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'transparent');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
const colors = [
  '#cdbeb1',
  '#ffda8c',
  '#72bcff',
  '#e37749',
  '#f8cca2',
  '#ffd997',
  '#9ff4fa',
  '#669dff',
  '#bbd6ff'
];
/** An equirectangular texture. Only Earth uses measured geography.
 * @param {number} id */
function map(id) {
  const surface = document.createElement('canvas');
  surface.width = 256;
  surface.height = 128;
  const c = surface.getContext('2d');
  if (!c) return null;
  const earth = document.getElementById('art-earth');
  if (id === 2 && earth instanceof HTMLImageElement && !earth.complete) return null;
  if (id === 2 && earth instanceof HTMLImageElement && earth.naturalWidth)
    c.drawImage(earth, 0, 0, 256, 128);
  else {
    c.fillStyle = colors[id];
    c.fillRect(0, 0, 256, 128);
  }
  const data = c.getImageData(0, 0, 256, 128);
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 256; x++) {
      const n = 4 * (256 * y + x),
        a = (x * tau) / 256;
      const u =
        y +
        Math.sin(a * 3 + y * 0.16) * 1.7 +
        Math.sin(7 * a + y * 0.35) * 0.6 +
        Math.sin(9 * a - y * 0.31) * 0.45;
      const turbulence =
        Math.sin(u * 0.37 + 2 * Math.sin(a * 2 + u * 0.08)) +
        0.46 * Math.sin(u * 0.9 + a * 3) +
        0.35 * Math.cos(u * 1.8 + a * 7);
      const grain = random(n) * 0.13;
      const band =
        0.88 +
        0.1 * Math.cos(0.44 * u) +
        0.09 * Math.cos(0.8 * u) +
        0.075 * Math.cos(2.1 * u) +
        0.05 * turbulence;
      const f =
        id === 4
          ? band
          : id === 5
            ? 0.5 + band * 0.46
            : id === 6 || id === 7
              ? 0.81 + band * 0.19
              : id === 2
                ? 1.16
                : 0.82 + turbulence * 0.12;
      const cloud = id === 2 ? Math.max(0, turbulence - 0.62) * 145 : 0;
      for (let k = 0; k < 3; k++) data.data[n + k] = data.data[n + k] * (f + grain) + cloud;
    }
  c.putImageData(data, 0, 0);
  if (id === 8 || id === 0) {
    for (let i = 0; i < 750; i++) {
      const x = 256 * random(i + 1),
        y = 128 * random(i + 321),
        r = 0.3 + Math.pow(random(i + 818), 5) * 7;
      c.fillStyle = '#e5f4ff5c';
      c.beginPath();
      c.arc(x, y, r, 0, tau);
      c.fill();
      c.fillStyle = '#3434415e';
      c.beginPath();
      c.arc(x + r * 0.18, y + r * 0.26, r, 0, tau);
      c.fill();
    }
  }
  if (id === 4) {
    for (let j = 0; j < 7; j++) {
      c.fillStyle = j % 2 ? '#bc6145' : '#e9b991';
      c.beginPath();
      c.ellipse(126, 78, 12 - j, 6 - j * 0.75, -0.1, 0, tau);
      c.fill();
    }
  }
  return c.getImageData(0, 0, 256, 128).data;
}
/** Cache the surface normals, longitude and latitude sampling coordinates per sphere.
 * @param {number} id */
function sphere(id) {
  const size = [56, 80, 112, 74, 190, 152, 104, 98, 104][id];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d'),
    texture = map(id);
  if (!texture || !c) return;
  const pixels = c.createImageData(size, size),
    light = new Float32Array(size * size),
    uv = new Uint16Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x,
        a = ((x + 0.5) * 2) / size - 1,
        b = ((y + 0.5) * 2) / size - 1;
      if (a * a + b * b > 1) continue;
      const z = Math.sqrt(1 - a * a - b * b);
      light[i] =
        0.072 +
        Math.pow(Math.max(0, -0.78 * a - 0.4 * b + 0.46 * z), 0.63) +
        Math.pow(1 - z, 4) * 0.34;
      uv[i] =
        Math.floor((0.5 + Math.asin(b) / Math.PI) * 128) * 256 +
        Math.floor(128 + (Math.atan2(a, z) * 256) / tau);
      pixels.data[4 * i + 3] = 255;
    }
  let last = -1,
    previous = NaN;
  /** @param {number} time */
  return (time, phase = 0) => {
    const shift = (Math.floor(time * (id === 8 ? 1.5 : 6 + id * 0.7)) + id * 29) & 255;
    if (shift !== last || phase !== previous) {
      if (id === 8 && phase !== previous) {
        for (let i = 0; i < light.length; i++) {
          if (!light[i]) continue;
          const x = (2 * ((i % size) + 0.5)) / size - 1,
            y = (2 * (Math.floor(i / size) + 0.5)) / size - 1;
          const dot =
            x * Math.sin(phase) - Math.sqrt(Math.max(0, 1 - x * x - y * y)) * Math.cos(phase);
          light[i] = 0.09 + Math.pow(Math.max(0, dot), 0.42);
        }
      }
      previous = phase;
      last = shift;
      for (let i = 0; i < uv.length; i++) {
        const l = light[i];
        if (!l) continue;
        const p = 4 * ((uv[i] & 65280) + ((uv[i] + shift) & 255));
        for (let k = 0; k < 3; k++) pixels.data[4 * i + k] = texture[p + k] * l + 5 * k;
      }
      c.putImageData(pixels, 0, 0);
    }
    return canvas;
  };
}
/** @type {Array<ReturnType<typeof sphere>>} */
const bodies = [];
/** @param {Brush} c @param {number} id @param {number} x @param {number} y @param {number} r @param {number} t */
export function planet(c, id, x, y, r, t, phase = 0) {
  const render = (bodies[id] ??= sphere(id));
  if (!render) return;
  const disc = render(t, phase);
  c.save();
  c.translate(x, y);
  c.rotate(id === 6 ? -1.35 : id === 5 ? -0.38 : -0.19);
  glow(c, 0, 0, r * 1.6, colors[id] + '66');
  for (let pass = 0; pass < 2; pass++) {
    if (pass) c.drawImage(disc, -r, -r, r * 2, r * 2);
    if (id !== 5 && id !== 6) continue;
    for (let j = 0; j < 44; j++) {
      if ((j > 27 && j < 30) || (id === 6 && j % 15 !== 0)) continue;
      c.strokeStyle = colors[id] + (j % 3 ? '99' : '66');
      c.lineWidth = r * 0.025;
      const a = r * (1.23 + j * 0.021);
      c.beginPath();
      c.ellipse(0, 0, a, a * 0.25, 0, pass ? 0 : Math.PI, pass ? Math.PI : tau);
      c.stroke();
    }
  }
  c.restore();
}
/** Compressed distances and periods for a readable moving illustration.
 * @param {Brush} c @param {number} w @param {number} h @param {number} t */
export function solarSystem(c, w, h, t) {
  const small = w <= 950,
    radius = small ? Math.min(w * 0.43, 255) : Math.min(w * 0.265, h * 0.45);
  const x = small ? w * 0.5 : w * 0.722,
    y = small ? 125 + radius * 0.77 : h * 0.51 + 32;
  c.save();
  c.translate(x, y);
  const scale = radius / 355;
  c.rotate(-0.39);
  glow(c, 0, 0, radius * 0.95, '#fda36244');
  for (let i = 0; i < 8; i++) {
    const a = (0.18 + i * 0.114) * radius;
    c.strokeStyle = '#ffd7ae1c';
    c.lineWidth = 0.85;
    c.beginPath();
    c.ellipse(0, 0, a, a * 0.68, 0, 0, tau);
    c.stroke();
  }
  // Fine asteroid belt between Mars and Jupiter.
  c.fillStyle = '#ffe3b9';
  for (let i = 0; i < 280; i++) {
    const angle = random(i + 93) * tau + t * 0.135;
    const d = (0.566 + random(i + 87) * 0.044) * radius;
    c.globalAlpha = 0.16 + 0.56 * random(i + 987);
    c.fillRect(Math.cos(angle) * d, Math.sin(angle) * d * 0.68, 1.5 * scale, 1.5 * scale);
  }
  c.globalAlpha = 1;
  glow(c, 0, 0, (124 + 8 * Math.sin(t * 0.8)) * scale, '#ff7213ac');
  glow(c, 0, 0, 65 * scale, '#ffdc79');
  c.fillStyle = '#fff5d3';
  c.beginPath();
  c.arc(0, 0, 28 * scale, 0, tau);
  c.fill();
  // A rotating photosphere and fine, unstable edge instead of a flat sun disc.
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 360; k++) {
    const theta = k * 2.4 + t * 0.041,
      r = (26 + random(k) * 6 + Math.sin(3 * t + k)) * scale;
    c.globalAlpha = 0.32 + 0.31 * Math.sin(k + t);
    glow(
      c,
      Math.cos(theta) * r,
      Math.sin(theta) * r,
      scale * (3 + random(k + 12) * 7),
      '#ffad41aa'
    );
  }
  c.restore();
  const positions = [0.95, 3.6, 5.45, 2.18, 0.7, 4.14, 6.22, 2.93];
  for (let i = 0; i < 8; i++) {
    const a = (0.18 + i * 0.114) * radius,
      // Keep neighbouring bodies separated even during a long visit.
      angle = positions[i] + t * 0.087 + 0.11 * Math.sin(t * 0.24 + i);
    const px = a * Math.cos(angle),
      py = a * 0.68 * Math.sin(angle),
      size = [8, 13, 18, 13, 43, 31, 22, 21][i] * scale;
    c.save();
    c.translate(px, py);
    c.rotate(0.39);
    planet(c, i, 0, 0, size, t);
    c.restore();
  }
  c.restore();
}
/** @type {HTMLCanvasElement|undefined} */
let band;
function galaxy() {
  if (band) return band;
  band = document.createElement('canvas');
  band.width = 1400;
  band.height = 700;
  const c = band.getContext('2d');
  if (!c) return band;
  for (let i = 0; i < 240; i++) {
    const x = random(i) * 1400,
      y = 480 - x * 0.31 + Math.cos(x * 0.012) * 29 + (random(i + 612) - 0.5) * 180;
    glow(
      c,
      x,
      y,
      24 + random(842 + i) * 115,
      ['#6497ff10', '#874bc916', '#97ceff11', '#cf9cfa0e'][i % 4]
    );
  }
  for (let i = 1; i < 15500; i++) {
    const x = random(i) * 1400,
      y =
        480 -
        x * 0.31 +
        Math.cos(x * 0.012) * 29 +
        (random(i + 15121) + random(i + 37171) - 1) * 143;
    c.fillStyle = i % 11 ? '#ccdfff40' : '#ffdfa188';
    c.fillRect(x, y, i % 21 ? 0.8 : 1.6, 1);
  }
  for (const [x, y, r] of [
    [1100, 152, 71],
    [320, 402, 42],
    [714, 103, 24]
  ]) {
    c.save();
    c.translate(x, y);
    c.rotate(-0.43);
    c.scale(1, 0.48);
    glow(c, 0, 0, r, '#9f97fd56');
    glow(c, 0, 0, r * 0.42, '#ffddc9ea');
    for (let i = 0; i < 820; i++) {
      const d = random(i) * r,
        a = d * 0.094 + (i % 2) * Math.PI + random(i + 777) * 0.95;
      c.fillStyle = i % 3 ? '#dad9ff4d' : '#dfa4ff99';
      c.fillRect(d * Math.cos(a), d * Math.sin(a), 1, 1.3);
    }
    c.restore();
  }
  return band;
}
/** @param {Brush} c @param {number} w @param {number} h @param {number} t @param {string} route @param {ReturnType<typeof import('../widgets/living-horizon/index.mjs').horizonClock>} clock */
export function heavens(c, w, h, t, route, clock) {
  if (route === 'settings') return;
  const desk = route === 'life',
    journal = route === 'journal',
    today = route === 'today';
  const top = w < 701 ? 62 : 76;
  const height = today || journal ? Math.min(h * 0.41, w < 600 ? 215 : 500) : h * 0.68;
  c.save();
  if (clock.daylight < 1) {
    c.globalAlpha = (1 - clock.daylight) * (journal ? 0.24 : today ? 0.46 : 0.92);
    c.drawImage(galaxy(), 0, top, w, Math.max(height * 1.22, 250));
    c.globalAlpha = 1;
  }
  if (today) {
    c.restore();
    return;
  }
  if (desk) solarSystem(c, w, h, t);
  else {
    if (clock.moon.elevation > 0) {
      const mx = w * (0.5 + 0.37 * clock.moon.west);
      const my = top + height * (0.68 - 0.51 * Math.sin((clock.moon.elevation * Math.PI) / 180));
      const r = w < 600 ? 13 : Math.min(32, w * 0.02);
      c.globalAlpha = Math.min(1, clock.moon.elevation / 7) * (1 - clock.daylight * 0.5);
      glow(c, mx, my, r * 2.4, '#afc8ff52');
      planet(c, 8, mx, my, r, t, clock.elongation);
      c.globalAlpha = 1;
    }
    for (let i = 0; i < 3; i++) {
      const angle = i * 2.1 + t * 0.019;
      planet(
        c,
        [3, 1, 4][i],
        w * (0.49 + 0.42 * Math.cos(angle + 0.8)),
        top + height * (0.44 + 0.33 * Math.sin(angle)),
        (w < 600 ? 3 : 5) + 2 * i,
        t
      );
    }
    c.strokeStyle = '#cee9ff48';
    c.lineWidth = 0.85;
    c.beginPath();
    for (const [u, v] of [
      [0.29, 0.32],
      [0.34, 0.22],
      [0.374, 0.32],
      [0.42, 0.27],
      [0.45, 0.46],
      [0.398, 0.51],
      [0.374, 0.32]
    ]) {
      const x = w * u + 7 * Math.sin(t * 0.026),
        y = top + v * height * 0.64;
      c.lineTo(x, y);
      glow(c, x, y, 6, '#aaceffb0');
      c.fillStyle = '#fff';
      c.fillRect(x - 1, y - 1, 2, 2);
    }
    c.stroke();
  }
  // Aircraft, satellites and brief meteors follow different paths and cadences.
  for (let i = 0; i < 3; i++) {
    const f = (t / [37, 57, 13][i] + [0.23, 0.03, 0.97][i]) % 1;
    if (i === 2 && f > 0.115) continue;
    const p = i === 2 ? f / 0.115 : f;
    const x = w * (i === 1 ? 1 - p : i === 2 ? 0.7 - p * 0.42 : p),
      y = top + height * ([0.53, 0.14, 0.05][i] + p * [-0.45, 0.46, 0.78][i]);
    if (i === 2) {
      const trail = c.createLinearGradient(x, y, x + 105, y - 61);
      trail.addColorStop(0, 'white');
      trail.addColorStop(1, '#aaeaff00');
      c.strokeStyle = trail;
      c.globalAlpha = Math.sin(p * Math.PI);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 105, y - 61);
      c.stroke();
    }
    const flash = i === 1 && t % 1.7 < 0.22;
    glow(c, x, y, flash ? 16 : 7, flash ? '#ff795f' : '#c5e6ff');
    c.fillStyle = flash ? '#ff4545' : 'white';
    c.fillRect(x - 1, y - 1, 2, 2);
    if (i === 1) {
      c.fillStyle = '#82ffcd';
      c.fillRect(x + 5, y + 2, 1.8, 1.8);
    }
  }
  c.restore();
}
