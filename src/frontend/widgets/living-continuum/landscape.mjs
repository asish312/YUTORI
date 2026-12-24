import { reflectLake, shoreline } from './lake.mjs';
import { scatter, disc, halo } from './first-light.mjs';

/** @typedef {import('../living-horizon/signals.mjs').LivingSignals} LivingSignals */
/** @typedef {import('../../../contracts/api.mjs').Snapshot['healthArc']} HealthArc */
/** @typedef {CanvasRenderingContext2D} Brush */

/** @typedef {{daylight:number,phase:string,illumination:number,label:string,illustrative:boolean,sun?:{x:number,y:number,up:number,elevation:number},moon?:{x:number,y:number,up:number,elevation:number}}} SkyState */
/** @typedef {{zoom:number,tiltX:number,tiltY:number,pointerX:number,pointerY:number,pointerActive:boolean}} CameraState */
/** @typedef {{x:number,y:number,born:number}} WaterRipple */
/** @typedef {{sx:number,sy:number,tx:number,ty:number,hue:number,born:number}} EvidenceFlight */

const TAU = Math.PI * 2;

/** Smooth interpolated value noise for natural geological ridgelines.
 * @param {number} x */
function ridgeNoise(x) {
  const n = Math.floor(x);
  const f = x - n;
  const u = f * f * (3 - 2 * f);
  return scatter(n) + (scatter(n + 1) - scatter(n)) * u;
}

/** @type {Path2D[]} */
const ridgePaths = [];
function getRidge(/** @type {number} */ k) {
  if (ridgePaths[k]) return ridgePaths[k];
  const path = new Path2D();
  path.moveTo(-0.2, 0.2);
  const steps = 420;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const z = u * 6.5 + k * 37.3;
    // Layered geological silhouette with gentle alpine saddles (no jagged cartoon teeth)
    const profile =
      0.58 * ridgeNoise(z) +
      0.24 * ridgeNoise(z * 2.3 + 4.1) +
      0.11 * ridgeNoise(z * 5.7 + 9.2) +
      0.05 * ridgeNoise(z * 13.4 + 2.7) +
      0.02 * ridgeNoise(z * 29.1);
    const valley = 0.28 + 0.72 * Math.pow(Math.abs(2 * u - 1), 1.55);
    const h = (0.045 + 0.19 * valley) * (1 - k * 0.22) * profile;
    path.lineTo(u * 1.4 - 0.2, -Math.max(0, h));
  }
  path.lineTo(1.2, 0.2);
  ridgePaths[k] = path;
  return path;
}

/** Natural aerial-perspective mountain layers (soft, hazy, cinematic — zero neon outlines).
 * @param {Brush} c @param {number} w @param {number} h @param {number} line @param {string} phase @param {CameraState} cam */
function drawMountains(c, w, h, line, phase, cam) {
  const scaleY = Math.min(w * 0.88, h) * 1.48;
  const tones =
    phase === 'day'
      ? [
          ['#8aa6bf', '#c2d3e0'],
          ['#63819c', '#95aec2'],
          ['#3a546d', '#5c758c'],
          ['#1a2b3d', '#2b3e52']
        ]
      : phase === 'dawn'
        ? [
            ['#7c788a', '#c9b3a4'],
            ['#4d5268', '#8a7f88'],
            ['#282e42', '#4c4e60'],
            ['#111826', '#1c2434']
          ]
        : phase === 'dusk'
          ? [
              ['#5a5268', '#a88478'],
              ['#353449', '#64545e'],
              ['#1c2032', '#343242'],
              ['#0d111d', '#161c2b']
            ]
          : [
              ['#223659', '#637da6'],
              ['#112345', '#304f76'],
              ['#081933', '#112e4b'],
              ['#060a12', '#0c121e']
            ];

  for (let k = 0; k < 4; k++) {
    const p = getRidge(k);
    c.save();
    c.translate(cam.tiltX * (k + 1) * 7, line + cam.tiltY * (k + 1) * 2);
    c.scale(w * (0.98 + k * 0.015), scaleY);
    const g = c.createLinearGradient(0, -0.18, 0, 0);
    g.addColorStop(0, tones[k][0]);
    g.addColorStop(1, tones[k][1]);
    c.fillStyle = g;
    c.fill(p);
    c.restore();

    // Soft aerial mist sheet nestled between every mountain range
    const mistAlpha =
      phase === 'dawn' ? 0.22 : phase === 'dusk' ? 0.14 : phase === 'day' ? 0.18 : 0.09;
    const mistRgb =
      phase === 'dawn'
        ? '235,214,196'
        : phase === 'dusk'
          ? '216,178,162'
          : phase === 'day'
            ? '216,232,244'
            : '148,172,206';
    const mg = c.createLinearGradient(0, line - 36 + k * 8, 0, line + 4);
    mg.addColorStop(0, 'rgba(' + mistRgb + ',0)');
    mg.addColorStop(1, 'rgba(' + mistRgb + ',' + mistAlpha * (1 - k * 0.18) + ')');
    c.fillStyle = mg;
    c.fillRect(0, line - 36 + k * 8, w, 40 - k * 8);
  }
}

/** Delicate, low-contrast rolling valley mist drifting horizontally.
 * @param {Brush} c @param {number} w @param {number} line @param {number} t @param {string} phase */
function drawMist(c, w, line, t, phase) {
  const strength =
    phase === 'dawn' ? 0.22 : phase === 'day' ? 0.08 : phase === 'dusk' ? 0.12 : 0.07;
  const col = phase === 'dawn' ? '238,220,202' : phase === 'dusk' ? '210,182,172' : '198,216,234';
  c.save();
  for (let i = 0; i < 4; i++) {
    const x = ((t * (5 + i * 2.1) + i * w * 0.34) % (w * 1.6)) - w * 0.3;
    halo(
      c,
      x,
      line - 4 - i * 8,
      w * (0.36 + (i % 2) * 0.18),
      18 + i * 9,
      'rgba(' + col + ',' + strength * (0.65 + 0.35 * Math.sin(t * 0.2 + i)) + ')'
    );
  }
  c.restore();
}

/** Soft naturalistic clouds (zero cartoon blobs).
 * @param {Brush} c @param {number} w @param {number} h @param {number} line @param {number} t @param {string} phase */
function drawClouds(c, w, h, line, t, phase) {
  if (phase === 'night') return;
  const col = phase === 'dawn' ? '240,214,196' : phase === 'dusk' ? '224,182,162' : '242,246,250';
  const alpha = phase === 'day' ? 0.18 : 0.12;
  c.save();
  for (let i = 0; i < 5; i++) {
    const u = (scatter(i * 19.3) + t * (0.0028 + i * 0.0008)) % 1.35;
    const cx = (u - 0.18) * w;
    const cy = line * (0.14 + scatter(i * 7.7) * 0.36);
    const rx = w * (0.14 + scatter(i * 3.1) * 0.12);
    const ry = h * (0.015 + scatter(i * 4.3) * 0.016);
    halo(c, cx, cy, rx, ry, 'rgba(' + col + ',' + alpha + ')');
    halo(
      c,
      cx + rx * 0.32,
      cy + ry * 0.25,
      rx * 0.65,
      ry * 0.85,
      'rgba(' + col + ',' + alpha * 0.65 + ')'
    );
  }
  c.restore();
}

/** Long-exposure photographic night sky: understated dusty Milky Way + Kelvin pinpoint stars + rare meteor.
 * @param {Brush} c @param {number} w @param {number} h @param {number} line @param {number} t @param {number} alpha @param {CameraState} cam */
function drawNightSky(c, w, h, line, t, alpha, cam) {
  if (alpha <= 0.02) return;
  c.save();
  // Very subtle warm-silver Milky Way band (photographic, zero purple/cyan neon!)
  c.save();
  c.translate(w * 0.52 + cam.tiltX * 4, line * 0.42 + cam.tiltY * 2);
  c.rotate(-0.42);
  halo(c, 0, 0, w * 0.66, h * 0.17, 'rgba(168,184,212,' + alpha * 0.085 + ')');
  halo(c, -w * 0.08, h * 0.012, w * 0.34, h * 0.09, 'rgba(210,198,184,' + alpha * 0.055 + ')');
  halo(c, w * 0.04, 0, w * 0.38, h * 0.024, 'rgba(4,7,14,' + alpha * 0.38 + ')');
  c.restore();

  // A drifting curtain of light along the northern shore.
  const sway = Math.sin(t * 0.085) * 0.04;
  c.save();
  c.globalCompositeOperation = 'screen';
  c.globalAlpha = alpha;
  halo(c, w * 0.49, line, w * 0.45, h * 0.17, 'rgba(255,151,86,.62)');
  halo(c, w * (0.22 + sway), line * 0.78, w * 0.38, h * 0.21, 'rgba(38,178,190,.30)');
  halo(c, w * 0.87, line * 0.73, w * 0.42, h * 0.25, 'rgba(120,101,201,.36)');
  // Soft vertical rays sample a continuous wave. No stepped polygon edges.
  const step = Math.max(2, w / 240);
  for (let x = 0; x < w; x += step) {
    const u = x / w;
    const v =
      0.56 +
      0.15 * Math.sin(6 * u + t * 0.19) +
      0.064 * Math.sin(16 * u + t * 0.29) +
      0.019 * Math.sin(43 * u + t * 0.43);
    const y = line * v;
    const strength =
      (0.18 + 0.08 * Math.sin(24 * u + t * 0.55) + 0.025 * Math.cos(80 * u + t * 0.4)) *
      (0.35 + Math.abs(u - 0.5) * 1.3);
    const ray = c.createLinearGradient(0, y - h * 0.33, 0, y + h * 0.095);
    ray.addColorStop(0, 'rgba(90,126,255,0)');
    ray.addColorStop(0.55, 'rgba(114,107,252,' + strength * 0.46 + ')');
    ray.addColorStop(
      0.79,
      'rgba(' + (u < 0.5 ? '55,255,197' : '136,152,255') + ',' + strength + ')'
    );
    ray.addColorStop(1, 'rgba(53,203,241,0)');
    c.fillStyle = ray;
    c.fillRect(x, y - h * 0.33, step + 0.15, h * 0.43);
  }
  c.restore();
  // Pinpoint stars with warm and cool highlights.
  const count = w < 600 ? 210 : 470;
  for (let i = 0; i < count; i++) {
    const x = scatter(i * 7.3) * w + cam.tiltX * (1.5 + scatter(i * 4.1) * 5);
    const y = scatter(i * 11.7) * line * 0.96 + cam.tiltY * 2.2;
    const mag = scatter(i * 3.9);
    const r = mag > 0.94 ? 1.45 : mag > 0.78 ? 0.95 : 0.55;
    const twinkle = 0.78 + 0.22 * Math.sin(t * (0.9 + mag * 1.4) + i * 3.1);
    const temp = scatter(i * 5.7);
    const tint = temp > 0.78 ? '#f4dfc4' : temp < 0.22 ? '#cfe0f6' : '#f4f6fa';
    c.globalAlpha = alpha * (0.28 + mag * 0.68) * twinkle;
    if (mag > 0.94) halo(c, x, y, 5.5, 5.5, 'rgba(232,238,248,0.28)');
    disc(c, x, y, r, tint);
  }
  c.globalAlpha = 1;

  // Rare quiet shooting meteor (every ~22 seconds)
  const cycle = Math.floor(t / 22);
  const f = (t % 22) / 1.1;
  if (f < 1 && alpha > 0.45) {
    const x0 = w * (0.2 + scatter(cycle * 9.1) * 0.6);
    const y0 = line * (0.08 + scatter(cycle * 4.7) * 0.24);
    const x1 = x0 + 120 * f;
    const y1 = y0 + 42 * f;
    const mg = c.createLinearGradient(x1, y1, x1 - 70, y1 - 24);
    mg.addColorStop(0, 'rgba(244,246,250,' + alpha * Math.sin(f * Math.PI) * 0.72 + ')');
    mg.addColorStop(1, 'rgba(200,214,235,0)');
    c.strokeStyle = mg;
    c.lineWidth = 1.0;
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x1 - 70, y1 - 24);
    c.stroke();
  }
  c.restore();
}

/** Understated photographic Moon crescent with natural mare shading & soft earthshine.
 * @param {Brush} c @param {number} x @param {number} y @param {number} r @param {number} illum @param {number} alpha */
function drawMoon(c, x, y, r, illum, alpha) {
  if (alpha <= 0.04) return;
  c.save();
  c.globalAlpha = alpha;
  halo(c, x, y, r * 4.2, r * 4.2, 'rgba(196,210,232,0.12)');
  halo(c, x, y, r * 1.9, r * 1.9, 'rgba(224,232,244,0.18)');
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fillStyle = '#121826';
  c.fill();
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.clip();
  const mg = c.createRadialGradient(x - r * 0.22, y - r * 0.18, r * 0.1, x, y, r * 1.05);
  mg.addColorStop(0, '#eef1f5');
  mg.addColorStop(0.65, '#c4ccd6');
  mg.addColorStop(1, '#7c8796');
  c.fillStyle = mg;
  const k = Math.max(0.03, Math.min(1, illum));
  c.beginPath();
  c.arc(x, y, r, -Math.PI / 2, Math.PI / 2);
  c.ellipse(x, y, Math.abs(1 - 2 * k) * r, r, 0, Math.PI / 2, -Math.PI / 2, k < 0.5);
  c.closePath();
  c.fill();
  c.clip();
  c.drawImage(lunarSurface(), x - r, y - r, r * 2, r * 2);
  c.restore();
  c.restore();
}

let lunarMap = /** @type {HTMLCanvasElement|undefined} */ (undefined);
function lunarSurface() {
  if (lunarMap) return lunarMap;
  const map = document.createElement('canvas');
  map.width = map.height = 256;
  const brush = map.getContext('2d');
  if (brush) {
    for (let i = 1; i < 2000; i++) {
      const x = scatter(i * 9.72) * 256,
        y = scatter(i * 5.33) * 256;
      const r = 0.4 + Math.pow(scatter(i * 4.21), 8) * (i < 200 ? 32 : 7);
      disc(brush, x, y, r, 'rgba(39,57,94,.14)');
      disc(brush, x + r * 0.23, y + r * 0.21, r * 0.83, 'rgba(253,249,227,.16)');
    }
  }
  lunarMap = map;
  return map;
}

/** @param {Brush} c @param {number} x @param {number} y @param {number} r @param {number} t */
function drawRingedPlanet(c, x, y, r, t) {
  c.save();
  c.translate(x, y);
  c.rotate(-0.36 + 0.09 * Math.sin(t * 0.24));
  halo(c, 0, 0, r * 3.6, r * 2.5, 'rgba(255,180,96,.25)');
  const tilt = 0.255 + 0.055 * Math.cos(t * 0.31);
  for (const front of [false, true]) {
    if (front) {
      c.save();
      disc(c, 0, 0, r, '#c48258');
      c.clip();
      for (let j = 0; j < 85; j++) {
        const u = j / 85;
        c.fillStyle =
          'rgba(' + (j % 4 ? '255,227,156' : '126,62,56') + ',' + (0.1 + scatter(j) * 0.36) + ')';
        c.fillRect(-r, r * (u * 2 - 1), r * 2, r * (0.018 + 0.036 * scatter(j * 3)));
      }
      const shade = c.createRadialGradient(r * 0.74, -r * 0.6, 0, 0, 0, r * 1.28);
      shade.addColorStop(0, '#fff5c9');
      shade.addColorStop(0.32, '#ffe0a550');
      shade.addColorStop(0.65, '#39244377');
      shade.addColorStop(0.86, '#060c22f5');
      shade.addColorStop(1, '#35263a');
      c.fillStyle = shade;
      c.fillRect(-r, -r, r * 2, r * 2);
      c.restore();
      c.strokeStyle = '#ffdf9e80';
      c.lineWidth = 0.9;
      c.beginPath();
      c.arc(0, 0, r, -1.9, 0.31);
      c.stroke();
    }
    for (let j = 0; j < 42; j++) {
      if (j === 27 || j === 28 || j === 37) continue;
      const a = r * (1.24 + j * 0.024);
      c.beginPath();
      c.ellipse(0, 0, a, a * tilt, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
      c.strokeStyle = 'rgba(255,220,157,' + ((j < 10 ? 0.19 : 0.36) + scatter(j) * 0.43) + ')';
      c.lineWidth = Math.max(0.36, r * 0.016);
      c.stroke();
    }
    for (let i = 0; i < 100; i++) {
      const a = t * (0.33 + scatter(i) * 0.28) + i * 2.4;
      if (Math.sin(a) > 0 !== front) continue;
      const d = r * (1.4 + 0.84 * scatter(i * 4));
      disc(c, d * Math.cos(a), d * tilt * Math.sin(a), r * 0.016, '#fff4d4');
    }
  }
  const angle = t * 0.43 - 0.5;
  const mx = r * 2.6 * Math.cos(angle),
    my = r * 1.46 * Math.sin(angle);
  halo(c, mx, my, r * 0.38, r * 0.38, '#ffda8baa');
  disc(c, mx, my, Math.max(1.9, r * 0.071), '#fff5da');
  c.restore();
}

/** Natural wildlife kept ultra-subtle and realistic (distant birds, tiny fireflies).
 * @param {Brush} c @param {number} w @param {number} h @param {number} line @param {number} t @param {string} phase @param {number} dust */
function drawLife(c, w, h, line, t, phase, dust) {
  if (!dust) return;
  c.save();
  if (phase === 'dawn' || phase === 'dusk') {
    const dir = phase === 'dawn' ? 1 : -1;
    c.strokeStyle = phase === 'dawn' ? 'rgba(24,22,30,0.44)' : 'rgba(14,14,22,0.52)';
    c.lineWidth = 1.05;
    for (let i = 0; i < 5; i++) {
      const p = ((t * (0.015 + (i % 3) * 0.003) + i * 0.17) % 1.2) - 0.1;
      const bx = (dir > 0 ? p : 1 - p) * w;
      const by = line * (0.48 + (i % 3) * 0.08) + Math.sin(t * 0.9 + i * 1.9) * 7;
      const wing = Math.sin(t * (4.8 + i * 0.4) + i) * 3.6;
      const span = 5 + (i % 2) * 2.5;
      c.beginPath();
      c.moveTo(bx - span, by + wing);
      c.quadraticCurveTo(bx - span * 0.4, by - 2, bx, by);
      c.quadraticCurveTo(bx + span * 0.4, by - 2, bx + span, by + wing);
      c.stroke();
    }
  }
  if (phase !== 'day') {
    // Faint warm-amber natural fireflies hovering softly above shoreline
    const n = Math.round(26 * dust);
    for (let i = 0; i < n; i++) {
      const fx = scatter(i * 11.7) * w + Math.sin(t * (0.42 + scatter(i) * 0.4) + i) * 22;
      const fy = line + (h - line) * (0.08 + scatter(i * 3.9) * 0.45) - ((t * 4 + i * 13) % 36);
      const glow = Math.pow(0.5 + 0.5 * Math.sin(t * (1.3 + scatter(i * 6.3)) + i * 4.1), 3);
      halo(c, fx, fy, 12, 12, 'rgba(255,216,132,' + glow * 0.48 + ')');
      disc(c, fx, fy, 0.95, 'rgba(248,236,198,' + (0.25 + glow * 0.65) + ')');
    }
  }
  c.restore();
}

/** Silhouetted wooden sailboat with billowing sail, lone sailor, rippling wake
 * and soft reflection — gliding serenely from one side of the lake to the other.
 * @param {Brush} c @param {number} w @param {number} h @param {number} line @param {number} lakeH
 * @param {number} t @param {string} phase @param {number} lightX */
function drawShadowBoat(c, w, h, line, lakeH, t, phase, lightX) {
  const cycle = (((t * 0.011 + 0.24) % 2) + 2) % 2;
  const dir = cycle <= 1 ? 1 : -1;
  const u = cycle <= 1 ? cycle : 2 - cycle;
  const x = -0.06 * w + u * 1.12 * w;
  const depth = 0.28 + Math.sin(u * Math.PI) * 0.08;
  const y = line + lakeH * depth;
  const scale = Math.max(0.68, Math.min(1.45, Math.min(w, h) / 680)) * (0.86 + depth * 0.55);
  const bob = Math.sin(t * 1.05) * 1.5 * scale;
  const rock = Math.sin(t * 0.78 + 0.5) * 0.026;
  const fromLight = lightX >= x ? 1 : -1;
  const rim =
    phase === 'day'
      ? 'rgba(255,252,240,0.45)'
      : phase === 'night'
        ? 'rgba(218,232,255,0.44)'
        : 'rgba(255,210,162,0.48)';
  const hullTone = phase === 'day' ? 'rgba(18,28,38,0.82)' : 'rgba(6,10,18,0.92)';

  // Trailing gentle V-shaped wake shimmering across the surface.
  c.save();
  for (let i = 0; i < 8; i++) {
    const f = i / 8;
    const wx = x - dir * (22 + f * 76) * scale;
    const spread = (3 + f * 15) * scale;
    c.strokeStyle =
      phase === 'night'
        ? 'rgba(196,216,245,' + (1 - f) * 0.16 + ')'
        : 'rgba(245,232,216,' + (1 - f) * 0.18 + ')';
    c.lineWidth = Math.max(0.5, (1.1 - f * 0.6) * scale);
    c.beginPath();
    c.moveTo(wx, y + 3.5 * scale + Math.sin(t * 2.1 + i) * 0.8);
    c.lineTo(wx - dir * 13 * scale, y + 3.5 * scale + spread * 0.36);
    c.moveTo(wx, y + 3.5 * scale);
    c.lineTo(wx - dir * 13 * scale, y + 3.5 * scale - spread * 0.15);
    c.stroke();
  }
  c.restore();

  /** @param {boolean} mirror */
  function paintHull(mirror) {
    c.save();
    c.translate(x, y + bob);
    c.rotate(mirror ? -rock : rock);
    c.scale(dir * scale, mirror ? -scale * 0.78 : scale);
    if (mirror) c.globalAlpha = 0.34;

    // Graceful wooden hull silhouette.
    c.fillStyle = hullTone;
    c.beginPath();
    c.moveTo(-29, -3);
    c.quadraticCurveTo(-8, -0.5, 19, -5.5);
    c.lineTo(27, -9);
    c.quadraticCurveTo(23, 1.5, 16, 4.5);
    c.lineTo(-21, 4.5);
    c.quadraticCurveTo(-26, 2.5, -29, -3);
    c.closePath();
    c.fill();

    // Slender mast & angled wooden boom.
    c.strokeStyle = hullTone;
    c.lineWidth = 1.7;
    c.beginPath();
    c.moveTo(4, -3);
    c.lineTo(3, -43);
    c.moveTo(4, -10);
    c.lineTo(-17, -14);
    c.stroke();

    // Softly billowing gaff/triangular sail with subtle light transparency.
    c.fillStyle =
      phase === 'day'
        ? 'rgba(30,44,58,0.68)'
        : phase === 'night'
          ? 'rgba(20,28,44,0.78)'
          : 'rgba(28,24,36,0.78)';
    c.beginPath();
    c.moveTo(3, -41);
    c.quadraticCurveTo(-13, -27, -17, -14);
    c.quadraticCurveTo(-5, -10, 3, -10);
    c.closePath();
    c.fill();

    // Soft rim light along the sail & gunwale facing the Moon/Sun.
    if (!mirror) {
      c.strokeStyle = rim;
      c.lineWidth = 0.8;
      c.beginPath();
      if (fromLight * dir >= 0) {
        c.moveTo(3, -41);
        c.lineTo(3, -10);
      } else {
        c.moveTo(3, -41);
        c.quadraticCurveTo(-13, -27, -17, -14);
      }
      c.moveTo(-27, -3);
      c.quadraticCurveTo(-6, -0.5, 26, -8.5);
      c.stroke();
    }

    // Quiet seated sailor silhouette at the helm.
    c.fillStyle = hullTone;
    c.beginPath();
    c.ellipse(-16, -7.5, 2.8, 4.1, -0.1, 0, TAU);
    c.fill();
    c.beginPath();
    c.arc(-16, -13, 2.2, 0, TAU);
    c.fill();
    c.restore();
  }

  // Soft wavy reflection clipped beneath the waterline.
  paintHull(true);
  paintHull(false);
}

/** Realistic calm lake water with smooth blended specular light (zero barcode fillRects!),
 * drifting activity lanterns and interactive touch ripples.
 * @param {LivingSignals} signals
 * @param {Brush} c @param {number} w @param {number} h @param {number} line @param {number} t
 * @param {SkyState} sky @param {number} sunX @param {number} moonX @param {WaterRipple[]} ripples @param {CameraState} cam */
function drawWater(c, w, h, line, t, sky, sunX, moonX, ripples, cam, signals) {
  const phase = sky.phase;
  const lakeH = Math.max(1, h - line);
  const colX = phase === 'night' ? moonX : sunX;
  reflectLake(c, w, h, line, t, phase, colX, ripples);
  c.save();
  c.beginPath();
  c.rect(0, line, w, lakeH);
  c.clip();

  drawShadowBoat(c, w, h, line, lakeH, t, phase, colX);

  const colRgb =
    phase === 'night' ? '210,224,242' : phase === 'day' ? '234,244,252' : '242,202,162';
  halo(
    c,
    colX,
    line + 4,
    Math.min(w * 0.24, 175),
    lakeH * 0.92,
    'rgba(' + colRgb + ',' + (phase === 'night' ? 0.14 : 0.22) + ')'
  );
  halo(
    c,
    colX,
    line + 2,
    Math.min(w * 0.09, 64),
    lakeH * 0.56,
    'rgba(' + colRgb + ',' + (phase === 'night' ? 0.18 : 0.26) + ')'
  );

  // Interactive pointer / touch water ripples
  for (let i = ripples.length - 1; i >= 0; i--) {
    const rp = ripples[i];
    const age = t - rp.born;
    if (age < 0 || age > 2.2) continue;
    const p = age / 2.2;
    const rr = 1 + age * 48;
    c.strokeStyle = 'rgba(218,228,242,' + (1 - p) * 0.24 + ')';
    c.lineWidth = 0.85 - p * 0.45;
    c.beginPath();
    c.ellipse(rp.x, Math.max(line + 4, rp.y), rr, rr * 0.25, 0, 0, TAU);
    c.stroke();
  }

  // One paper lantern per recorded activity. Stabilise positions between saves.
  let n = 0;
  for (const domain of signals.domains) {
    for (let j = 0; j < domain.observed; j++) {
      const i = n++;
      const depth = 0.26 + 0.36 * scatter(i * 12 + 35);
      const x =
        w * (0.08 + 0.84 * ((0.735 + i * 0.618034) % 1)) +
        Math.sin(t * 0.19 + i * 4) * Math.min(12, w * 0.015) +
        cam.tiltX * 3;
      const y = line + lakeH * depth + 1.3 * Math.sin(i + t * 0.9);
      const breeze = Math.sin(i + t * 1.8);
      const size =
        Math.min(w / 620, 1.3) *
        (0.57 + depth) *
        Math.min(1, Math.sqrt(16 / signals.coverage.observed));
      c.save();
      c.translate(x, y);
      c.scale(size, size);
      const hue = domain.hue;
      halo(c, 0, -10, 38, 34, 'hsla(' + hue + ',97%,72%,.56)');
      halo(c, 0, 7, 13, 31, 'rgba(255,180,80,.48)');
      // Break each reflection into warm, tapered glints along moving crests.
      const reflection = c.createLinearGradient(-10, 0, 10, 0);
      reflection.addColorStop(0, 'rgba(255,165,65,0)');
      reflection.addColorStop(0.5, '#ffe9ab');
      reflection.addColorStop(1, 'rgba(255,165,65,0)');
      c.fillStyle = reflection;
      for (let k = 0; k < 42; k++) {
        const z = k / 42;
        const crest = Math.sin(t * 2.3 + i * 11 + z * 25 + Math.sin(z * 14 - t));
        const offset = crest * (1 + 6 * z) + Math.sin(t * 1.6 + k * 2.74) * z * 4;
        c.save();
        c.translate(offset, 1 + z * 39);
        c.scale(0.64 + 0.26 * crest + 0.48 * scatter(k + i * 2), 1);
        c.globalAlpha = (1 - z) * (0.49 + 0.36 * Math.sin(k * 3.1 - t * 2 + crest));
        c.fillRect(-10, 0, 20, 1.4);
        c.restore();
      }
      const ring = (t * 0.29 + i * 0.37) % 1;
      c.strokeStyle = 'rgba(255,224,164,' + 0.29 * Math.sin(ring * Math.PI) + ')';
      c.lineWidth = 0.77;
      c.beginPath();
      c.ellipse(0, 1, 12 + ring * 20, 2.6 + ring * 5, 0, 0, TAU);
      c.stroke();
      c.rotate(breeze * 0.048);
      const silk = c.createLinearGradient(-8, 0, 8, 0);
      silk.addColorStop(0, 'hsl(' + hue + ',72%,55%)');
      silk.addColorStop(0.2, '#ffa552');
      silk.addColorStop(0.5, '#fffbd2');
      silk.addColorStop(0.8, '#ffc96b');
      silk.addColorStop(1, 'hsl(' + hue + ',86%,60%)');
      c.fillStyle = silk;
      c.beginPath();
      c.roundRect(-7, -18, 14, 17, 2);
      c.fill();
      c.fillStyle = '#673642';
      c.fillRect(-10, -2, 20, 2);
      c.fillStyle = '#fff3c9';
      c.fillRect(-7, -18, 14, 1.3);
      halo(c, 0, -9, 14 + breeze, 18, '#ffda8166');
      c.restore();
    }
  }
  c.restore();
}

/** Real-day subtle horizon arc driven strictly by live Health_Daily_Metrics timestamps.
 * @param {Brush} c @param {number} w @param {number} line @param {HealthArc|null} healthArc */
function drawRealDayArc(c, w, line, healthArc) {
  if (!healthArc) return;
  const hasSteps = healthArc.hourlySteps && healthArc.hourlySteps.length > 0;
  const hasSleep = Boolean(healthArc.sleepStart && healthArc.sleepEnd);
  if (!hasSteps && !hasSleep) return;
  c.save();
  const rX = Math.min(w * 0.34, 320);
  const rY = Math.min(line * 0.28, 125);
  const cx = w * 0.5;
  const cy = line - 4;
  c.strokeStyle = 'rgba(218,226,238,0.08)';
  c.lineWidth = 0.7;
  c.beginPath();
  c.ellipse(cx, cy, rX, rY, 0, Math.PI, TAU);
  c.stroke();
  const parseHour = (/** @type {string} */ iso) => {
    const m = iso.match(/T(\d{2}):(\d{2})/);
    return m ? Number(m[1]) + Number(m[2]) / 60 : null;
  };
  if (hasSleep) {
    const h0 = parseHour(healthArc.sleepStart);
    const h1 = parseHour(healthArc.sleepEnd);
    if (h0 !== null && h1 !== null) {
      c.strokeStyle = 'rgba(182,204,232,0.32)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.ellipse(
        cx,
        cy,
        rX,
        rY,
        0,
        Math.PI + (h0 / 24) * Math.PI,
        Math.PI + (Math.max(h0 + 0.25, h1) / 24) * Math.PI
      );
      c.stroke();
    }
  }
  if (hasSteps) {
    const maxS = Math.max(1, ...healthArc.hourlySteps.map((s) => s.steps));
    for (const s of healthArc.hourlySteps) {
      const a = Math.PI + ((s.hour + 0.5) / 24) * Math.PI;
      const ratio = s.steps / maxS;
      const px = cx + Math.cos(a) * rX;
      const py = cy + Math.sin(a) * rY;
      halo(
        c,
        px,
        py,
        4 + ratio * 6,
        4 + ratio * 6,
        'rgba(234,212,174,' + (0.12 + ratio * 0.26) + ')'
      );
      disc(c, px, py, 1.1 + ratio * 1.9, 'rgba(246,232,204,' + (0.4 + ratio * 0.5) + ')');
    }
  }
  c.restore();
}

/** Delicate guiding living light mote (calm warm-ivory firefly with silky fading trail).
 * Swoops straight to hovered/focused UI elements to guide the user through the world.
 * @param {Brush} c @param {Array<{x:number,y:number}>} trail @param {number} t @param {boolean} focused */
function drawGuideWisp(c, trail, t, focused) {
  if (!trail.length) return;
  const head = trail[trail.length - 1];
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < trail.length - 1; i++) {
    const u = (i + 1) / trail.length;
    const p = trail[i];
    c.globalAlpha = u * (focused ? 0.52 : 0.28);
    halo(c, p.x, p.y, 2 + u * 7, 2 + u * 7, 'rgba(240,218,176,0.65)');
    disc(c, p.x, p.y, 0.5 + u * 1.25, '#fffaf0');
  }
  const breath = 0.9 + 0.1 * Math.sin(t * 3.1);
  c.globalAlpha = focused ? 0.96 : 0.78;
  halo(
    c,
    head.x,
    head.y,
    (focused ? 28 : 19) * breath,
    (focused ? 28 : 19) * breath,
    'rgba(240,214,168,0.42)'
  );
  disc(c, head.x, head.y, focused ? 2.8 : 2.1, '#fffdf6');
  if (focused) {
    c.strokeStyle = 'rgba(240,218,176,0.42)';
    c.lineWidth = 0.85;
    c.beginPath();
    c.arc(head.x, head.y, 12 + Math.sin(t * 2.8) * 2.4, 0, TAU);
    c.stroke();
  }
  c.restore();
}

/** Confirmed backend write launches a calm champagne-gold evidence arc into the Present nexus.
 * @param {Brush} c @param {number} t @param {EvidenceFlight[]} flights */
function drawFlights(c, t, flights) {
  if (!flights.length) return;
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let i = flights.length - 1; i >= 0; i--) {
    const fl = flights[i];
    const age = t - fl.born;
    const dur = 1.4;
    if (age < 0 || age > dur) continue;
    const u = age / dur;
    const e = 1 - Math.pow(1 - u, 3);
    const mx = (fl.sx + fl.tx) * 0.5;
    const my = Math.min(fl.sy, fl.ty) - 80;
    for (let k = 0; k < 16; k++) {
      const v = Math.max(0, e - k * 0.025);
      const px = (1 - v) * (1 - v) * fl.sx + 2 * (1 - v) * v * mx + v * v * fl.tx;
      const py = (1 - v) * (1 - v) * fl.sy + 2 * (1 - v) * v * my + v * v * fl.ty;
      const fade = (1 - k / 16) * (1 - Math.max(0, (u - 0.85) / 0.15));
      c.globalAlpha = fade * 0.72;
      halo(c, px, py, (1 - k / 20) * 11, (1 - k / 20) * 11, 'rgba(240,214,168,0.6)');
      disc(c, px, py, (1 - k / 20) * 2.1, '#fffdf4');
    }
  }
  c.restore();
}

/** Restrained natural-light renderer for YUTORI's Living Sanctuary.
 * @param {Brush} c @param {number} w @param {number} h @param {number} time
 * @param {SkyState} sky @param {LivingSignals} signals @param {HTMLElement[]} _orbs
 * @param {number} dust @param {number} depth @param {number} pulse
 * @param {CameraState} cam @param {WaterRipple[]} ripples @param {EvidenceFlight[]} flights @param {HealthArc|null} healthArc
 * @param {Array<{x:number,y:number}>} [guideTrail] @param {number} [_guideHue] @param {boolean} [guideFocused] */
export function landscape(
  c,
  w,
  h,
  time,
  sky,
  signals,
  _orbs,
  dust,
  depth,
  pulse,
  cam,
  ripples,
  flights,
  healthArc,
  guideTrail = [],
  _guideHue = 42,
  guideFocused = false
) {
  const prefs = document.documentElement.dataset;
  const cinema = prefs.sky === 'cinematic';
  const phase = sky.phase || 'night';
  const brightPhone = w < 600 && (phase === 'day' || phase === 'dawn');
  const line = h * ((brightPhone ? 0.71 : 0.74) - depth * 0.05) + cam.tiltY * 3;
  const sunX =
    sky.sun && !sky.illustrative
      ? w * Math.max(0.1, Math.min(0.9, sky.sun.x))
      : w * (w < 600 ? 0.16 : 0.18);
  const sunY =
    phase === 'night'
      ? line + 45
      : line - Math.min(w * 0.65, h) * (0.04 + sky.daylight * 0.34) + cam.tiltY * 4;
  const sunR = Math.min(w * 0.026, h * 0.024);
  const drift = time * 0.23;
  const moonX =
    sky.moon && !sky.illustrative
      ? w * Math.max(0.8, Math.min(0.88, sky.moon.x))
      : w * (0.85 + 0.025 * Math.sin(drift));
  const moonY = h * (w < 600 ? 0.205 : 0.27) + cam.tiltY * 4 + Math.sin(drift * 0.86) * h * 0.019;
  const moonR = Math.min(w * 0.034, h * 0.038, 36);
  const planetX = w * (0.155 + 0.018 * Math.sin(drift)) + cam.tiltX * 8;
  const planetY = h * (w < 600 ? 0.21 : 0.26) + cam.tiltY * 6 + Math.sin(drift * 1.3) * h * 0.023;
  const planetR = Math.min(w * 0.049, h * 0.068, 72);

  const wind = prefs.organic === 'false' ? 0 : time;
  const water = prefs.water === 'false' ? 0 : time;

  c.clearRect(0, 0, w, h);
  c.save();

  if (Math.abs(cam.zoom - 1) > 0.002) {
    c.translate(w * 0.5, h * 0.55);
    c.scale(cam.zoom, cam.zoom);
    c.translate(-w * 0.5, -h * 0.55);
  }

  // Calm atmospheric sky gradient (natural photographic tones, zero neon!)
  const sg = c.createLinearGradient(0, 0, 0, line);
  if (phase === 'day') {
    sg.addColorStop(0, '#3a6692');
    sg.addColorStop(0.58, '#7ea6c8');
    sg.addColorStop(1, '#d4e2ec');
  } else if (phase === 'dawn') {
    sg.addColorStop(0, '#222b44');
    sg.addColorStop(0.5, '#705b88');
    sg.addColorStop(0.78, '#ed997f');
    sg.addColorStop(1, '#d9b59a');
  } else if (phase === 'dusk') {
    sg.addColorStop(0, '#141c30');
    sg.addColorStop(0.5, '#634e92');
    sg.addColorStop(0.8, '#db7392');
    sg.addColorStop(1, '#c48f78');
  } else {
    sg.addColorStop(0, '#050810');
    sg.addColorStop(0.48, '#0b1935');
    sg.addColorStop(0.78, '#173960');
    sg.addColorStop(0.92, '#596698');
    sg.addColorStop(1, '#fcb892');
  }
  c.fillStyle = sg;
  c.fillRect(-w * 0.2, -h * 0.2, w * 1.4, line + h * 0.2);

  const nightAlpha = phase === 'night' ? 1 : phase === 'dusk' ? 0.5 : phase === 'dawn' ? 0.28 : 0;
  drawNightSky(c, w, h, line, time, nightAlpha, cam);
  drawClouds(c, w, h, line, wind, phase);

  if (cinema && phase !== 'day') {
    drawRingedPlanet(c, planetX, planetY, planetR, time);
  }

  const moonAlpha =
    phase === 'night'
      ? 0.92
      : phase === 'dusk'
        ? 0.68
        : phase === 'dawn'
          ? 0.4
          : sky.moon && sky.moon.up > 0
            ? 0.22
            : 0;
  drawMoon(c, moonX, moonY, moonR, sky.illumination ?? 0.5, moonAlpha);

  if (phase !== 'night') {
    const glow = phase === 'day' ? '#fffaf094' : '#ffc4968a';
    halo(c, sunX, line, w * 0.48, h * 0.24, glow);
    halo(c, sunX, sunY, sunR * 5, sunR * 5, glow);
    halo(c, sunX, sunY, sunR * 2, sunR * 2, '#fff6c8db');
    disc(c, sunX, sunY, sunR, '#fffbf0');
  }

  drawRealDayArc(c, w, line, healthArc);
  drawMountains(c, w, h, line, phase, cam);
  shoreline(c, w, h, line, phase);
  drawMist(c, w, line, wind, phase);
  drawWater(c, w, h, line, water, sky, sunX, moonX, ripples, cam, signals);
  // Far shore windows and their rippled reflections.
  if (phase !== 'day') {
    for (let i = 1; i <= 54; i++) {
      const x = w * ((i % 2 ? 0.12 : 0.83) + 0.17 * (scatter(i * 1.37) - 0.5));
      const y = line - 1.5 - scatter(i * 9.2) * 4;
      const l = 0.52 + 0.31 * scatter(i * 4) + 0.12 * Math.sin(wind * 0.6 + i);
      halo(c, x, y, 5, 4, 'rgba(255,160,71,' + l * 0.44 + ')');
      disc(c, x, y, 0.45 + scatter(i * 7.2) * 0.62, 'rgba(255,220,157,' + l + ')');
      halo(c, x, line + 2, 1.8, 8 + scatter(i * 3.7) * 16, 'rgba(255,175,95,' + l * 0.3 + ')');
    }
  }
  drawLife(c, w, h, line, wind, phase, dust);

  if (pulse) {
    halo(c, w * 0.5, line, w * 0.34, h * 0.16, 'rgba(238,214,170,' + pulse * 0.18 + ')');
  }
  c.restore();

  drawFlights(c, time, flights);
  drawGuideWisp(c, guideTrail, time, guideFocused);
}
