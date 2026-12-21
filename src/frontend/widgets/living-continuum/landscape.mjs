import { scatter, disc, halo, orbit, planetPosition } from './first-light.mjs';

/** @typedef {import('../living-horizon/signals.mjs').LivingSignals} LivingSignals */
/** @typedef {CanvasRenderingContext2D} Brush */

/** @param {number} x */
function terrain(x) {
  const n = Math.floor(x);
  return scatter(n) + (scatter(n + 1) - scatter(n)) * (x - n);
}

// Normalized silhouettes never change during a frame. Reuse them across displays.
/** @type {Path2D[]} */
const peaks = [];
function createRidge(/** @type {number} */ k) {
  const path = new Path2D();
  path.moveTo(0, 0);
  for (let i = 0; i <= 1440; i++) {
    const u = i / 1440;
    const z = u * 8 + k * 44;
    const profile =
      0.56 * terrain(z) +
      0.25 * terrain(z * 2.8) +
      0.12 * terrain(z * 8) +
      0.05 * terrain(z * 22) +
      0.02 * terrain(z * 73);
    const coast = Math.pow(Math.abs(2 * u - 1), 2);
    const rise = (0.1 + 0.22 * coast) * (1 - k * 0.19) * profile - 0.008 * k;
    path.lineTo(u, -Math.max(0, rise));
  }
  path.lineTo(1, 0);
  return path;
}

/** @param {Brush} c @param {number} w @param {number} h @param {number} line @param {number} sun @param {number} light */
function ridges(c, w, h, line, sun, light) {
  c.save();
  c.translate(0, line);
  c.scale(w, Math.min(w * 0.72, h));
  for (let k = 0; k < 4; k++) {
    peaks[k] ??= createRidge(k);
    const g = c.createLinearGradient(0, -0.12, 0, 0);
    g.addColorStop(0, ['#414677', '#232b58', '#101b37', '#070e21'][k]);
    g.addColorStop(1, ['#9483a7', '#575386', '#283760', '#0b152f'][k]);
    c.fillStyle = g;
    c.fill(peaks[k]);
    halo(c, sun / w, 0, 0.28, 0.165, light > 0.45 ? '#ffa46099' : '#9cbeff35');
  }
  c.restore();
}

/** @param {Brush} c @param {number} w @param {number} h @param {number} t @param {number} power */
function aurora(c, w, h, t, power) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (const side of [-1, 1]) {
    const sway = 0.085 * Math.sin(t * 0.38 + side);
    c.save();
    if (side === 1) {
      c.translate(w, 0);
      c.scale(-1, 1);
    }
    const hue = side === 1 ? 263 : 175;
    for (let j = 0; j < 30; j++) {
      const v = j / 30;
      c.beginPath();
      c.moveTo(-w * 0.14, h * (0.22 + side * 0.11 + v * 0.24));
      c.bezierCurveTo(
        w * (0.24 + v * 0.15),
        h * (0.72 + sway),
        w * (0.03 + v * 0.04),
        h * (0.59 + sway),
        w * 0.46,
        h * (0.91 - v * 0.12)
      );
      c.lineWidth = j % 7 === 0 ? 0.8 : 2 + v * v * 38;
      c.strokeStyle =
        'hsla(' + (hue + v * 31) + ',90%,64%,' + power * (j % 7 === 0 ? 0.15 : 0.02) + ')';
      c.stroke();
    }
    c.restore();
  }
  c.restore();
}

/** Winding River of Light inspired by quiet horizon flow + real signal physics.
 * Calm cyan-blue = sleep/hydration · Warm gold = movement/meals · Soft violet-amber = confirmed miss.
 * @param {Brush} c @param {number} w @param {number} h @param {number} line @param {number} t
 * @param {LivingSignals} signals @param {number} dust */
function riverOfLight(c, w, h, line, t, signals, dust) {
  if (!dust) return;
  const calm = Math.max(signals.sleep.intensity, signals.hydration.intensity);
  const warmth = Math.max(signals.movement.intensity, signals.nourishment.intensity);
  const anyMissed =
    signals.sleep.missed ||
    signals.movement.missed ||
    signals.hydration.missed ||
    signals.nourishment.missed;
  const baseHue = anyMissed ? 276 : warmth >= calm && warmth > 0 ? 39 : 196;
  const flowSpeed = 0.08 + signals.movement.intensity * 0.14;
  /** @param {number} u */
  const centerX = (u) => w * (0.5 + Math.sin(u * Math.PI * 1.65 - 0.5 + Math.sin(t * 0.12) * 0.08) * (0.04 + u * 0.18));
  /** @param {number} u */
  const riverY = (u) => line + (h - line) * (u * u * 0.85 + u * 0.15);

  c.save();
  c.globalCompositeOperation = 'lighter';
  // Soft ribbon sheen winding from the dark horizon toward the foreground.
  for (let band = 0; band < 3; band++) {
    c.beginPath();
    for (let i = 0; i <= 48; i++) {
      const u = i / 48;
      const x = centerX(u);
      const y = riverY(u);
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    const hue = band === 1 ? 42 : baseHue;
    c.strokeStyle = 'hsla(' + hue + ',82%,72%,' + (band === 0 ? 0.09 : band === 1 ? 0.06 + warmth * 0.08 : 0.045) + ')';
    c.lineWidth = band === 0 ? 44 : band === 1 ? 14 : 3.2;
    c.lineCap = 'round';
    c.stroke();
  }
  // Living light particles drifting smoothly along the winding river.
  const count = Math.round(90 * dust);
  for (let i = 0; i < count; i++) {
    const u = (scatter(i * 13.7) + t * flowSpeed * (0.45 + scatter(i * 3.1) * 0.9)) % 1;
    const spread = (scatter(i * 7.3) - 0.5) * (10 + u * 110);
    const x = centerX(u) + spread;
    const y = riverY(u) + (scatter(i * 19.1) - 0.5) * (2 + u * 6);
    const r = (0.65 + scatter(i * 5.9) * 1.45) * (0.55 + u * 0.85);
    const pick = i % 5 === 0 ? 42 : i % 3 === 0 ? 192 : baseHue;
    const alpha = Math.sin(u * Math.PI) * (0.34 + (warmth + calm) * 0.28);
    c.globalAlpha = Math.min(0.9, alpha);
    const col = 'hsl(' + pick + ',92%,78%)';
    if (r > 1.35) halo(c, x, y, r * 5.5, r * 2.8, 'hsla(' + pick + ',90%,70%,0.38)');
    disc(c, x, y, r, col);
  }
  c.restore();
}

/** @param {Brush} c @param {number} w @param {number} h @param {number} t
 * @param {LivingSignals} signals @param {HTMLElement[]} chips @param {number} dust */
function currents(c, w, h, t, signals, chips, dust) {
  if (!dust) return;
  const active = chips.findIndex((el) => el.matches(':hover,:focus-visible'));

  const choices = signals.domains.flatMap((dom, i) => (dom.observed ? [i] : []));
  if (active < 0 && !choices.length) return;
  const cycle = t * (0.23 + signals.movement.intensity * 0.08);
  const index = active >= 0 ? active : choices[Math.floor(cycle) % choices.length];
  const dom = signals.domains[index];
  const box = chips[index].getBoundingClientRect();
  if (box.bottom < 0 || box.top > h) return;
  const targetX = box.left + box.width / 2,
    targetY = box.top + box.height / 2;
  const color = 'hsl(' + dom.hue + ',95%,76%)';
  c.save();
  c.globalCompositeOperation = 'lighter';
  const phase = cycle % 1;
  const strength = active >= 0 ? 1 : Math.min(1, phase * 6, (1 - phase) * 6) * 0.63;
  c.globalAlpha = strength * 0.35;
  halo(c, targetX, targetY, box.width * 1.15, 80, color);
  for (const side of [-1, 1]) {
    const origin = side < 0 ? -20 : w + 20;
    /** @param {number} u */
    function point(u) {
      const bend = Math.sin(u * Math.PI) * (Math.sin(t * 0.74 + u * 5 + index) * 0.055 + 0.105);
      return { x: origin + (targetX - origin) * u, y: targetY + side * h * bend };
    }
    c.strokeStyle = color;
    c.lineWidth = 0.8;
    c.beginPath();
    for (let i = 0; i <= 70; i++) {
      const p = point(i / 70);
      c.lineTo(p.x, p.y);
    }
    c.globalAlpha = strength * 0.47;
    c.stroke();
    for (let i = 0; i < 90 * dust; i++) {
      const u = (phase * -side + 1 + scatter(i)) % 1;
      const p = point(u);
      const offset = (scatter(i + 305) - 0.5) * 54 * (1 - u) ** 0.6;
      c.globalAlpha = strength * scatter(i + 8);
      disc(c, p.x, p.y + offset, 0.45 + 1.2 * scatter(i + 9), color);
    }
    for (let i = 0; i < Math.min(4, dom.observed + 1); i++) {
      const p = point((1 - phase * side + i * 0.29) % 1);
      c.globalAlpha = strength;
      halo(c, p.x, p.y, 17, 17, color);
      disc(c, p.x, p.y, 2.1, '#fffbee');
    }
  }
  c.restore();
}

/** @param {Brush} c @param {number} w @param {number} h @param {number} time
 * @param {number} daylight @param {LivingSignals} signals @param {HTMLElement[]} chips
 * @param {number} dust @param {number} depth @param {number} pulse */
export function landscape(c, w, h, time, daylight, signals, chips, dust, depth, pulse) {
  const prefs = document.documentElement.dataset;
  const cinema = prefs.sky === 'cinematic';
  const light = cinema ? 0.8 : daylight;
  const warm = light > 0.45;
  const sun = w * (w < 760 ? 0.092 : 0.168);
  const line = h * (0.869 - depth * 0.07);
  const y = line - Math.min(w * 0.72, h) * (cinema ? 0.128 : 0.12 + light * 0.16);
  const r = Math.min(w * 0.034, h * 0.029);
  const wind = prefs.organic === 'false' ? 0 : time;
  const water = prefs.water === 'false' ? 0 : time;
  c.clearRect(0, 0, w, h);
  c.save();
  if (!cinema) {
    const sky = c.createLinearGradient(0, 0, 0, line);
    sky.addColorStop(0, 'rgba(11,60,115,' + daylight * 0.8 + ')');
    sky.addColorStop(1, 'rgba(101,189,226,' + daylight * 0.96 + ')');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, line);
  }
  halo(c, w * 0.91, h * 0.64, w * 0.44, h * 0.52, cinema ? '#4e398048' : '#2c74b362');
  halo(c, w * 0.04, h * 0.45, w * 0.36, h * 0.52, cinema ? '#00708048' : '#5272ae4c');
  if (cinema) aurora(c, w, h, wind, 0.38 + signals.hydration.intensity * 0.24);
  if (dust) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 120 * dust; i++) {
      const x = scatter(i * 7) * w,
        y = scatter(i * 7 + 1) * h * 0.74;
      const size = scatter(i + 12) ** 4;
      c.globalAlpha =
        (0.45 + 0.36 * Math.sin(time * 1.35 + i * 7)) * (cinema ? 1 : 1 - daylight * 0.85);
      const color = i % 3 ? '#bfe8ff' : '#ffdd96';
      if (size > 0.68) {
        halo(c, x, y, 9 * size, 9 * size, color + '62');
        halo(c, x, y, 1, 7 * size, color);
        halo(c, x, y, 6 * size, 0.8, color);
      }
      disc(c, x, y, 0.5 + size, color);
    }
    c.restore();
  }
  const tint = warm ? '#ff9753' : '#96ccff';
  halo(c, sun, line, w * 0.6, h * 0.28, warm ? '#ff756499' : '#4788d18a');
  halo(c, sun, y, w * 0.32, h * 0.24, tint + '7c');
  c.save();
  c.globalCompositeOperation = 'lighter';
  halo(c, sun, y, 6 * r, 6 * r, tint + '8e');
  halo(c, sun, y, 3 * r, 3 * r, '#fff4cc96');
  disc(c, sun, y, r, warm ? '#fffde0' : '#e3f8ff');
  halo(c, sun, y, 12 * r, 1.5, '#fff5cfde');
  c.restore();
  ridges(c, w, h, line, sun, light);
  const sea = c.createLinearGradient(0, line, 0, h);
  sea.addColorStop(0, warm ? '#705675' : '#385380');
  sea.addColorStop(0.19, '#22325a');
  sea.addColorStop(1, '#050b1c');
  c.fillStyle = sea;
  c.fillRect(0, line, w, h - line);
  c.save();
  c.beginPath();
  c.rect(0, line, w, h - line);
  c.clip();
  halo(c, sun, line, w * 0.25, h * 0.17, tint + 'bc');
  halo(c, sun, line, r * 1.6, h * 0.14, '#ffe6be86');
  for (let i = 0; i < 550; i++) {
    const d = scatter(i) ** 2;
    const reflection = i % 3 === 0;
    const x = reflection ? sun + (scatter(i + 77) - 0.5) * r * (1.5 + d * 5) : scatter(i + 105) * w;
    const a = Math.sin(i * 73 + water * (1.5 + scatter(i) * 2.1));
    c.globalAlpha =
      (1 - d * 0.85) *
      (0.5 + a * 0.46) *
      (reflection ? 0.86 : 0.18 + signals.hydration.intensity * 0.2);
    c.fillStyle = reflection && warm ? '#fff4c6' : '#a6c9ff';
    c.fillRect(x, line + d * (h - line), 1 + scatter(i + 5) * (12 + d * 32), 0.6 + d * 1.25);
  }
  c.restore();
  if (cinema && !document.querySelector('#first-light:not([hidden])')) {
    const p = planetPosition(w, h);
    orbit(c, p.x, p.y - h * depth * 0.14, p.r, wind, 1, dust);
  }
  halo(
    c,
    w * 0.5,
    h * 0.5,
    Math.max(w * 0.4, 335),
    h * 0.65,
    prefs.theme === 'obsidian' ? '#030619eb' : '#08112ac7'
  );
  if (prefs.theme === 'obsidian') {
    c.fillStyle = '#02041b38';
    c.fillRect(0, 0, w, h);
  }
  if (pulse)
    halo(c, w * 0.5, h * 0.52, w * 0.55, h * 0.42, 'rgba(255,209,128,' + pulse * 0.25 + ')');
  riverOfLight(c, w, h, line, water, signals, dust);
  currents(c, w, h, time, signals, chips, dust);
  c.restore();
}
