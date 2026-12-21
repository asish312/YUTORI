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

/** Realistic perspective water shimmer, subtle underwater fish/ripples, & drifting twilight boat.
 * Calm cyan-blue = sleep/hydration · Warm gold = movement/meals · Soft violet = confirmed miss.
 * @param {Brush} c @param {number} w @param {number} h @param {number} line @param {number} t
 * @param {LivingSignals} signals @param {number} dust @param {number} phaseGlow */
function riverOfLight(c, w, h, line, t, signals, dust, phaseGlow) {
  const warm = phaseGlow > 0.45 ? 1 : 0;
  const lakeH = Math.max(1, h - line);
  const calm = Math.max(signals.sleep.intensity, signals.hydration.intensity);
  const warmth = Math.max(signals.movement.intensity, signals.nourishment.intensity);
  const anyMissed =
    signals.sleep.missed ||
    signals.movement.missed ||
    signals.hydration.missed ||
    signals.nourishment.missed;
  const accentHue = anyMissed ? 276 : warmth >= calm && warmth > 0 ? 38 : warm ? 34 : 204;

  // Clip water reflections strictly to the lake surface.
  c.save();
  c.beginPath();
  c.rect(0, line, w, lakeH);
  c.clip();

  // Gentle perspective water mist hugging the far shoreline so water meets mountains naturally.
  const mist = c.createLinearGradient(0, line, 0, line + lakeH * 0.36);
  mist.addColorStop(
    0,
    phaseGlow > 0.7
      ? 'rgba(255,188,136,0.18)'
      : warm
        ? 'rgba(235,172,130,0.16)'
        : 'rgba(130,170,220,0.13)'
  );
  mist.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = mist;
  c.fillRect(0, line, w, lakeH * 0.36);

  // Subtle horizontal drifting shimmer glints (no thick flat stroke tubes or rounded caps).
  if (dust) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    const shimmerCount = Math.round(70 * dust);
    for (let i = 0; i < shimmerCount; i++) {
      const depth = Math.pow(scatter(i * 11.3), 1.75);
      const y = line + 4 + depth * (lakeH - 8);
      const drift = Math.sin(t * (0.45 + scatter(i * 2.9) * 0.6) + i * 3.1) * (10 + depth * 28);
      const baseX = scatter(i * 7.1) * w;
      const x = (((baseX + drift) % w) + w) % w;
      const len = 3 + depth * (14 + scatter(i * 5.7) * 24);
      const thick = 0.55 + depth * 0.95;
      const flicker = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.4 + i * 4.7));
      const hue = i % 3 === 0 ? 40 : accentHue;
      c.globalAlpha = (0.09 + (warmth + calm) * 0.1) * flicker * (0.35 + depth * 0.65);
      c.fillStyle = 'hsl(' + hue + ',88%,82%)';
      c.fillRect(x - len / 2, y, len, thick);
    }
    c.restore();
  }

  // Subtle underwater fish gliding calmly beneath the surface + occasional soft rise ripple.
  const sBase = Math.max(0.72, Math.min(1.22, Math.min(w / 1100, h / 720)));
  c.save();
  for (let f = 0; f < 3; f++) {
    const dir = f % 2 === 0 ? 1 : -1;
    const speed = 10 + f * 3.5;
    const travel = ((t * speed + f * 260) % (w + 180)) - 90;
    const fx = dir > 0 ? travel : w - travel;
    const fy = line + lakeH * (0.54 + f * 0.14) + Math.sin(t * 0.7 + f * 2.1) * 5;
    const wag = Math.sin(t * (3.2 + f * 0.6) + f) * 2.6;
    const fLen = (8.5 + f * 1.8) * sBase;
    c.save();
    c.translate(fx, fy);
    c.scale(dir, 1);
    c.globalAlpha = warm ? 0.24 : 0.28;
    // Soft luminous silhouette so they feel alive underwater without looking cartoonish.
    c.fillStyle = f === 1 ? '#ffd6a1' : '#8ed1ea';
    c.beginPath();
    c.moveTo(fLen, 0);
    c.quadraticCurveTo(fLen * 0.1, -3.1 * sBase, -fLen * 0.55, wag * 0.25);
    c.lineTo(-fLen * 1.05, -2.5 * sBase + wag);
    c.lineTo(-fLen * 0.85, wag * 0.5);
    c.lineTo(-fLen * 1.05, 2.5 * sBase + wag);
    c.lineTo(-fLen * 0.55, wag * 0.25);
    c.quadraticCurveTo(fLen * 0.1, 3.1 * sBase, fLen, 0);
    c.closePath();
    c.fill();
    c.restore();
    // Occasional gentle surface ring drifting above the fish.
    const rp = (t * 0.18 + f * 0.37) % 1;
    if (rp < 0.45) {
      const rr = (rp / 0.45) * 18 * sBase;
      c.globalAlpha = (1 - rp / 0.45) * 0.16;
      c.strokeStyle = '#cfe8ff';
      c.lineWidth = 0.75;
      c.beginPath();
      c.ellipse(fx, fy - 2, rr, rr * 0.22, 0, 0, Math.PI * 2);
      c.stroke();
    }
  }
  c.restore();

  // Quiet wooden boat flowing smoothly left-to-right/right-to-left across the lake over time.
  const driftSpan = w * 0.42;
  const glideX = Math.sin(t * 0.045) * (driftSpan * 0.5);
  const bx = w * 0.55 + glideX;
  const by = line + lakeH * 0.43 + Math.sin(t * 0.85) * 1.8;
  const tilt = Math.sin(t * 0.62 + 0.4) * 0.024;
  const s = sBase;
  const lanternX = bx - 30 * s;

  // Real flickering lantern reflection ribbon cast downward across the water ripples.
  const lanternBoost = warm ? 0.82 : 1.15;
  c.save();
  c.globalCompositeOperation = 'lighter';
  const refH = lakeH * 0.46;
  for (let r = 0; r < 18; r++) {
    const f = r / 18;
    const ry = by + 5 * s + f * refH;
    const wave = Math.sin(t * 1.9 + r * 0.95) * (2.5 + f * 7);
    const rw = (5 + f * 19 + Math.sin(t * 2.4 + r * 1.3) * 3) * s;
    c.globalAlpha = (1 - f) * (0.34 + 0.1 * Math.sin(t * 2.8 + r)) * lanternBoost;
    c.fillStyle = r % 3 === 0 ? '#fff0c4' : '#ffbf6e';
    c.fillRect(lanternX + wave - rw / 2, ry, rw, (1.2 + f * 1.4) * s);
  }
  c.restore();

  // Delicate trailing wake rings drifting gently outward behind & beneath the moving hull.
  c.save();
  for (let k = 0; k < 3; k++) {
    const phase = (t * 0.24 + k / 3) % 1;
    c.globalAlpha = (1 - phase) * 0.18;
    c.strokeStyle = '#d9e6ff';
    c.lineWidth = 0.8;
    c.beginPath();
    c.ellipse(bx + phase * 18 * s, by + 3 * s, (38 + phase * 46) * s, (3 + phase * 4) * s, 0, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();

  // Underwater dark shadow reflection of the hull.
  c.save();
  c.globalAlpha = 0.34;
  c.fillStyle = '#03060f';
  c.beginPath();
  c.ellipse(bx, by + 6 * s, 36 * s, 4.2 * s, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();

  // Draw the wooden skiff & calm seated person (back view, watching the horizon).
  c.save();
  c.translate(bx, by);
  c.rotate(tilt);
  c.scale(s, s);

  // Thin resting oar trailing gently beside the boat toward the stern.
  c.strokeStyle = '#141926';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(8, -2);
  c.lineTo(38, 6.5);
  c.stroke();

  // Calm seated figure viewed from behind/three-quarter (subtle shoulders, head, gentle posture).
  c.fillStyle = '#0b101d';
  // Torso / cloak resting peacefully on the thwart bench.
  c.beginPath();
  c.moveTo(-2, -1);
  c.quadraticCurveTo(-4, -14, 1, -18);
  c.quadraticCurveTo(6, -18, 8, -14);
  c.quadraticCurveTo(11, -10, 10, -1);
  c.closePath();
  c.fill();
  // Head tilted slightly toward the glowing sunset horizon on the left.
  c.beginPath();
  c.arc(4.2, -22.2, 4.2, 0, Math.PI * 2);
  c.fill();
  // Soft sunset rim highlight on the left edge of hat/shoulder.
  c.strokeStyle = warm ? 'rgba(255,204,136,0.42)' : 'rgba(176,210,255,0.28)';
  c.lineWidth = 0.9;
  c.beginPath();
  c.arc(4.2, -22.2, 4.2, Math.PI * 0.72, Math.PI * 1.48);
  c.stroke();
  // Quiet brimmed straw/evening hat silhouette.
  c.fillStyle = '#0b101d';
  c.beginPath();
  c.ellipse(3.6, -24.8, 9.5, 1.9, -0.1, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.moveTo(-1, -25.2);
  c.quadraticCurveTo(3.6, -30.5, 8.2, -25.2);
  c.closePath();
  c.fill();

  // Slender wooden skiff hull with upturned bow (facing left toward horizon) & tapered stern.
  c.fillStyle = '#080c18';
  c.beginPath();
  c.moveTo(-36, -6.5);
  c.quadraticCurveTo(-22, -2.5, 0, -2);
  c.quadraticCurveTo(22, -2.5, 34, -5);
  c.quadraticCurveTo(26, 4.5, 8, 5.2);
  c.quadraticCurveTo(-18, 5.4, -36, -6.5);
  c.closePath();
  c.fill();
  // Subtle warm gunwale rim gleam catching evening light.
  c.strokeStyle = warm ? 'rgba(255,205,138,0.34)' : 'rgba(170,206,255,0.22)';
  c.lineWidth = 0.95;
  c.beginPath();
  c.moveTo(-36, -6.5);
  c.quadraticCurveTo(-22, -2.5, 0, -2);
  c.quadraticCurveTo(22, -2.5, 34, -5);
  c.stroke();

  // Fine lantern post curving off the bow.
  c.strokeStyle = '#151b2b';
  c.lineWidth = 1.1;
  c.beginPath();
  c.moveTo(-30, -4.5);
  c.quadraticCurveTo(-30.5, -13.5, -28.5, -13.5);
  c.lineTo(-30, -9.5);
  c.stroke();

  // Warm glowing brass bow lantern.
  const lPulse = 0.85 + 0.15 * Math.sin(t * 3.1);
  halo(c, -30, -9.5, 22 * lPulse, 18 * lPulse, 'rgba(255,190,104,0.42)');
  halo(c, -30, -9.5, 8 * lPulse, 8 * lPulse, 'rgba(255,232,168,0.85)');
  disc(c, -30, -9.5, 2.2, '#fff9e6');
  c.restore();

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
  const nowHour = new Date().getHours() + new Date().getMinutes() / 60;
  // Real time-of-day sun glow: dawn rose-gold (5–9), bright day (9–16), sunset coral (16–20), midnight indigo (20–5).
  const isDawn = nowHour >= 5 && nowHour < 9;
  const isDusk = nowHour >= 16 && nowHour < 20;
  const clockDay =
    nowHour >= 9 && nowHour < 16
      ? 1
      : isDawn
        ? (nowHour - 5) / 4
        : isDusk
          ? 1 - (nowHour - 16) / 4
          : 0.08;
  const light = cinema ? 0.35 + clockDay * 0.55 : daylight;
  const warm = isDawn || isDusk || light > 0.45;
  const sun = w * (w < 760 ? 0.11 : 0.14 + clockDay * 0.1);
  const line = h * (0.869 - depth * 0.07);
  const y = line - Math.min(w * 0.72, h) * (0.09 + light * 0.2);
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
  const tint = isDawn ? '#ffb082' : isDusk ? '#ff8752' : warm ? '#ffca82' : '#96ccff';
  halo(
    c,
    sun,
    line,
    w * 0.62,
    h * 0.3,
    isDawn ? '#ff9d8094' : isDusk ? '#ff6d5c9e' : warm ? '#ffb87584' : '#4788d18a'
  );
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
  riverOfLight(c, w, h, line, water, signals, dust, light);
  currents(c, w, h, time, signals, chips, dust);
  c.restore();
}
