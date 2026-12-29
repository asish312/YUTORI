import { random, glow, planet } from './celestial.mjs';
/** @typedef {CanvasRenderingContext2D} Brush */
/** @typedef {ReturnType<typeof import('../widgets/living-horizon/index.mjs').horizonClock>} Clock */
const rad = Math.PI / 180;
/** @param {number} v */
export function clamp(v) {
  return Math.min(1, Math.max(0, v));
}
// Circular heliocentric elements: mean longitude at J2000, degrees/day,
// radius in AU, inclination and ascending node. Only the naked-eye planets.
// Position errors are largest near Mercury. No claim of ephemeris precision.
const elements = [
  [252.25, 4.092335, 0.387, 7, 48.3, 0.84],
  [181.98, 1.60213, 0.723, 3.39, 76.7, 1.55],
  [355.45, 0.524039, 1.524, 1.85, 49.6, 1.04],
  [34.4, 0.083086, 5.203, 1.3, 100.5, 1.34],
  [49.94, 0.033459, 9.54, 2.49, 113.7, 1]
];
// RA in hours, declination in degrees. Orion, Cassiopeia, Crux,
// the Plough, Scorpius and the Summer Triangle.
const groups = [
  [
    [5.92, 7.4],
    [5.42, 6.35],
    [5.53, -0.3],
    [5.6, -1.2],
    [5.68, -1.9],
    [5.92, 7.4]
  ],
  [
    [5.53, -0.3],
    [5.24, -8.2],
    [5.8, -9.67],
    [5.68, -1.9]
  ],
  [
    [0.15, 59.15],
    [0.675, 56.54],
    [0.95, 60.7],
    [1.43, 60.23],
    [1.9, 63.7]
  ],
  [
    [12.44, -63.1],
    [12.52, -57.1]
  ],
  [
    [12.25, -58.75],
    [12.8, -59.7]
  ],
  [
    [13.79, 49.3],
    [13.4, 54.93],
    [12.9, 55.96],
    [12.26, 57],
    [11.06, 61.75],
    [11.03, 56.38],
    [11.9, 53.69],
    [12.26, 57]
  ],
  [
    [16, -22],
    [16.49, -26.43],
    [16.84, -34.3],
    [16.9, -42.4],
    [17.62, -43],
    [17.56, -37.1]
  ],
  [
    [18.62, 38.78],
    [20.69, 45.28],
    [19.85, 8.87],
    [18.62, 38.78]
  ]
];
/** The background star field is synthetic and fixed on the celestial sphere.
 * A second distribution follows the galactic plane (IAU galactic pole).
 * @param {Clock} clock @param {number} width @param {number} height */
function mapSky(clock, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext('2d');
  const size = width < 600 ? 0.76 : 1;
  /** @type {number[][]} */
  const points = [];
  if (!c) return { canvas, points };
  const pole = 27.128 * rad;
  for (let i = 1; i <= 12000; i++) {
    let ra = random(i) * 2 * Math.PI,
      dec = Math.asin(2 * random(i + 26012) - 1);
    const band = i > 3600;
    if (band) {
      const a = ra,
        b = (random(i + 42308) + random(i + 75004) - 1) * 0.32;
      const x = Math.cos(a) * Math.cos(b),
        y = Math.sin(a) * Math.cos(b),
        z = Math.sin(b);
      ra = 192.859 * rad + Math.atan2(y, x * Math.sin(pole) + z * Math.cos(pole));
      dec = Math.asin(-x * Math.cos(pole) + z * Math.sin(pole));
    }
    const p = clock.local(ra, dec);
    if (p.up <= 0 || p.x < -0.1 || p.x > 1.1 || p.y < -0.1) continue;
    const x = p.x * width,
      y = p.y * height,
      b = random(i + 7827);
    c.globalAlpha = clamp(p.up * 4) * (band ? 0.17 : 0.32 + 0.57 * b);
    if (band && i % 5 === 0) glow(c, x, y, (12 + 65 * b) * size, i % 3 ? '#7c9bea2f' : '#d891e64a');
    const r = (band ? 0.3 + 0.91 * b : 0.5 + 1.45 * b * b * b) * size;
    c.fillStyle = i % 7 ? '#c4dcff' : '#ffd9a6';
    c.fillRect(x, y, r, r);
    if (!band && b > 0.86) points.push([x, y, i]);
  }
  for (const group of groups) {
    c.beginPath();
    let prior = false;
    for (const [ra, dec] of group) {
      const p = clock.local(ra * 15 * rad, dec * rad);
      if (p.up < 0.06) {
        prior = false;
        continue;
      }
      const x = p.x * width,
        y = p.y * height;
      if (prior) c.lineTo(x, y);
      else c.moveTo(x, y);
      prior = true;
      points.push([x, y, ra]);
      c.globalAlpha = 0.9;
      glow(c, x, y, 10, '#a1c9ffbb');
      c.fillStyle = 'white';
      c.fillRect(x - 1, y - 1, 2, 2);
    }
    c.strokeStyle = '#b2d9ff37';
    c.lineWidth = 0.7;
    c.stroke();
  }
  return { canvas, points };
}
/** @type {ReturnType<typeof mapSky>|undefined} */
let atlas;
/** @type {Clock|undefined} */
let previous;
/** @param {Brush} c @param {Clock} clock @param {number} w @param {number} h @param {number} t */
export function skyDome(c, clock, w, h, t) {
  const { sun, moon } = clock;
  const dark = clamp((-sun.elevation - 4) / 11);
  const water = clock.illumination * clamp(moon.up * 3);
  c.save();
  if (dark > 0) {
    if (!atlas || previous !== clock || atlas.canvas.width !== w || atlas.canvas.height !== h) {
      atlas = mapSky(clock, w, h);
      previous = clock;
    }
    c.globalAlpha = dark * (1 - 0.45 * water);
    c.drawImage(atlas.canvas, 0, 0);
    for (const [x, y, i] of atlas.points) {
      c.globalAlpha = dark * (0.43 + 0.38 * Math.cos(i + t * (1.2 + random(i) * 2)));
      glow(c, x, y, 5, '#c2deff');
      c.fillStyle = '#e1faff';
      c.fillRect(x - 1, y - 1, 2, 2);
    }
    const cycle = Math.floor(t / 49),
      u = (t % 49) / 1.28;
    if (u > 0 && u < 1) {
      const x = w * (0.41 + random(cycle) * 0.5 - 0.33 * u),
        y = h * (0.08 + random(cycle + 48) * 0.23 + 0.29 * u);
      const g = c.createLinearGradient(x, y, x + 0.095 * w, y - 0.082 * h);
      g.addColorStop(0, '#fff');
      g.addColorStop(1, '#bddfff00');
      c.globalAlpha = dark * Math.sin(Math.PI * u);
      c.strokeStyle = g;
      c.lineWidth = 1.55;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + w * 0.095, y - h * 0.082);
      c.stroke();
      glow(c, x, y, 8, '#dcefff');
    }
  }
  for (const [lon, speed, r, inc, node, brightness] of elements) {
    const l = (lon + speed * clock.days) * rad;
    const x = r * Math.cos(l) + Math.cos(clock.sunLon),
      y = r * Math.sin(l) + Math.sin(clock.sunLon);
    const p = clock.position(
      Math.atan2(y, x),
      Math.atan2(r * Math.sin(l - node * rad) * Math.sin(inc * rad), Math.hypot(x, y))
    );
    const alpha = clamp(p.up * 8) * clamp((brightness * 4 - 5 - sun.elevation) / 7);
    if (alpha <= 0) continue;
    c.globalAlpha = alpha;
    glow(c, p.x * w, p.y * h, brightness * 9, r === 1.524 ? '#ff9669b6' : '#feecbbad');
    c.beginPath();
    c.arc(p.x * w, p.y * h, brightness * 1.55, 0, 2 * Math.PI);
    c.fillStyle = '#fff8e6';
    c.fill();
  }
  if (moon.elevation > 0 && clock.illumination > 0.01) {
    const r = Math.min(w, h) * 0.023;
    c.globalAlpha = clamp(moon.elevation / 6) * (1 - clock.daylight * 0.44);
    glow(c, w * moon.x, h * moon.y, r * 4, '#bdceff46');
    c.globalCompositeOperation = 'screen';
    planet(c, 8, w * moon.x, h * moon.y, r, 0, clock.elongation);
  }
  c.restore();
}
