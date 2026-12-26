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

/** Layered celestial stardust field — deep sapphire stars, warm gold dust, rare quiet shooting light.
 * @param {Brush} c @param {number} w @param {number} h @param {number} t @param {CameraState} cam @param {number} dust */
function drawStarfield(c, w, h, t, cam, dust) {
  const count = Math.round((w < 600 ? 150 : 320) * Math.max(0.35, dust || 0.35));
  c.save();
  for (let i = 0; i < count; i++) {
    const px = scatter(i * 7.31);
    const py = scatter(i * 13.17);
    const depth = 0.2 + scatter(i * 4.13) * 0.8;
    const x =
      ((((px * w + t * 1.4 * depth + cam.tiltX * 14 * depth) % (w + 40)) + (w + 40)) % (w + 40)) -
      20;
    const y =
      ((((py * h - t * 0.9 * depth + cam.tiltY * 9 * depth) % (h + 40)) + (h + 40)) % (h + 40)) -
      20;
    const mag = scatter(i * 3.91);
    const twinkle = 0.68 + 0.32 * Math.sin(t * (0.7 + mag * 1.6) + i * 2.7);
    const gold = scatter(i * 9.7) > 0.62;
    const r = mag > 0.95 ? 1.8 : mag > 0.8 ? 1.15 : 0.65;
    c.globalAlpha = (0.18 + mag * 0.62) * twinkle;
    if (mag > 0.93) {
      halo(
        c,
        x,
        y,
        gold ? 9 : 7,
        gold ? 9 : 7,
        gold ? 'rgba(245, 200, 107, 0.34)' : 'rgba(116, 206, 255, 0.32)'
      );
    }
    disc(c, x, y, r, gold ? '#ffe9b8' : '#cfe9ff');
  }
  c.globalAlpha = 1;

  // Quiet golden shooting mote crossing every ~19s
  const cycle = Math.floor(t / 19);
  const f = (t % 19) / 1.25;
  if (f < 1 && dust > 0) {
    const x0 = w * (0.15 + scatter(cycle * 9.1) * 0.62);
    const y0 = h * (0.08 + scatter(cycle * 4.7) * 0.34);
    const x1 = x0 + 165 * f;
    const y1 = y0 + 58 * f;
    const mg = c.createLinearGradient(x1, y1, x1 - 95, y1 - 34);
    mg.addColorStop(0, 'rgba(255, 232, 178, ' + Math.sin(f * Math.PI) * 0.68 + ')');
    mg.addColorStop(0.5, 'rgba(116, 208, 255, ' + Math.sin(f * Math.PI) * 0.25 + ')');
    mg.addColorStop(1, 'rgba(116, 208, 255, 0)');
    c.strokeStyle = mg;
    c.lineWidth = 1.1;
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x1 - 95, y1 - 34);
    c.stroke();
  }
  c.restore();
}

/** A staggered field of seeds accelerates into the core. Angular drift grows
 * towards the centre so a stream wraps around the petals before landing.
 * @param {Brush} c @param {number} w @param {number} h @param {number} cy
 * @param {number} t @param {number} dust @param {number} ratio */
function pollen(c, w, h, cy, t, dust, ratio) {
  const count = Math.round(
    (w < 620 || document.documentElement.dataset.quality === 'economy' ? 500 : 1120) * dust
  );
  c.save();
  c.globalCompositeOperation = 'lighter';
  const reach = Math.hypot(w, h) * 0.56;
  for (let i = 0; i < count; i++) {
    const seed = scatter(i * 11.7);
    const u = (scatter(i * 6.7) + t * (0.042 + 0.02 * seed + 0.012 * ratio)) % 1;
    const arc = i % 7;
    const theta =
      (arc * TAU) / 7 +
      t * 0.038 +
      u * u * 1.65 +
      (seed - 0.5) * (i % 3 ? 0.13 : 1.72) +
      0.045 * Math.sin(i + u * 9);
    const r = reach * (1 - u ** 1.25);
    const x = w / 2 + r * Math.cos(theta),
      y = cy + r * Math.sin(theta) * 0.79;
    if (x < 0 || x > w || y < 0 || y > h) continue;
    const warm = arc % 2 === 0;
    const power = scatter(118 + i * 15.1);
    c.globalAlpha = Math.min(1, u * 5, (1 - u) * 28) * (0.15 + 0.7 * power * power);
    const col = warm ? '#ffcf89' : '#7adfff';
    if (power > 0.92) {
      halo(c, x, y, 7, 7, warm ? '#ff9e304c' : '#5ddfff52');
      const v = 0.004 + power * 0.003;
      const tail = reach * (1 - Math.max(0, u - v) ** 1.25);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(
        w / 2 + tail * Math.cos(theta - v * 3.3 * u),
        cy + tail * Math.sin(theta - v * 3.3 * u) * 0.79
      );
      c.strokeStyle = warm ? '#ffc87370' : '#8fddff70';
      c.lineWidth = 0.85;
      c.stroke();
    }
    disc(c, x, y, 0.55 + power * power, col);
  }
  c.restore();
}

/** Procedural Bioluminescent Lotus of Light — blooms gently from real recorded observations.
 * The proportion of observed activities controls the warm light in the petals.
 * @param {Brush} c @param {number} cx @param {number} cy @param {number} size @param {number} t
 * @param {LivingSignals} signals @param {number} pulse */
function drawLivingLotus(c, cx, cy, size, t, signals, pulse) {
  const observed = signals.coverage.observed;
  const total = Math.max(1, signals.coverage.total);
  const ratio = Math.max(0.12, Math.min(1, observed / total));
  const breath = 1 + Math.sin(t * 0.85) * 0.028 + pulse * 0.06;

  c.save();
  c.translate(cx, cy);
  c.scale(breath, breath);
  c.globalCompositeOperation = 'screen';

  // Deep luminous halo behind the lotus
  halo(c, 0, 0, size * 2.55, size * 2.15, 'rgba(34, 118, 208, ' + (0.16 + ratio * 0.14) + ')');
  halo(
    c,
    0,
    -size * 0.08,
    size * 1.45,
    size * 1.35,
    'rgba(72, 202, 255, ' + (0.18 + ratio * 0.18) + ')'
  );
  halo(
    c,
    0,
    -size * 0.05,
    size * 0.68,
    size * 0.68,
    'rgba(245, 200, 107, ' + (0.24 + ratio * 0.22 + pulse * 0.2) + ')'
  );

  // Three layers of folded translucent petals. A stippled rim in the WebGL
  // layer follows the outer tips. Both renderers keep the same face-on centre.
  for (let layer = 0; layer < 3; layer++) {
    const length = size * [1, 0.77, 0.5][layer];
    const warm = layer === 2;
    const fill = c.createLinearGradient(0, 0, 0, -length);
    fill.addColorStop(0, '#ffd48e99');
    fill.addColorStop(0.26, warm ? '#ff9d5766' : '#1b487e50');
    fill.addColorStop(0.68, warm ? '#ffc47822' : '#3aa5eb27');
    fill.addColorStop(1, warm ? '#ffdf9899' : '#9beaff99');
    for (let i = 0; i < 8; i++) {
      c.save();
      c.rotate(
        (i * TAU) / 8 + (layer === 1 ? TAU / 16 : 0) + (layer === 1 ? 0.055 * Math.sin(t * 0.4) : 0)
      );
      const width = length * (0.32 + 0.05 * layer);
      c.globalAlpha = 0.42 + 0.32 * ratio + 0.16 * Math.cos((i * TAU) / 8 - t * 0.45);
      c.fillStyle = fill;
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(-width, -length * 0.44, -width * 0.78, -length * 0.62, 0, -length);
      c.bezierCurveTo(width * 0.78, -length * 0.62, width, -length * 0.44, 0, 0);
      c.fill();
      c.strokeStyle = warm ? '#ffdf97' : '#87e4ff';
      c.lineWidth = 1;
      c.stroke();
      for (let k = -6; k <= 6; k++) {
        c.beginPath();
        c.moveTo(0, 0);
        const fold = k / 6;
        c.bezierCurveTo(
          width * fold,
          -length * 0.44,
          width * 0.78 * fold,
          -length * 0.62,
          0,
          -length
        );
        c.lineWidth = k === 0 ? 1 : 0.55;
        c.strokeStyle = k === 0 ? '#fff4cbb0' : warm ? '#ffe4a156' : '#96deff58';
        c.stroke();
      }
      c.restore();
    }
  }

  // Glowing golden heart / living stamen core
  halo(c, 0, 0, size * 0.36, size * 0.36, 'rgba(255, 232, 168, ' + (0.48 + ratio * 0.36) + ')');
  halo(c, 0, 0, size * 0.16, size * 0.16, 'rgba(255, 250, 230, 0.92)');
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + t * 0.18;
    const d = size * (0.14 + 0.05 * Math.sin(t * 1.4 + i));
    disc(c, Math.cos(a) * d, Math.sin(a) * d, 1.15, '#ffe7a6');
  }
  c.restore();
}

/** Bioluminescent rising firefly motes drifting softly upward through the sanctuary.
 * @param {Brush} c @param {number} w @param {number} h @param {number} t @param {number} dust */
function drawFireflies(c, w, h, t, dust) {
  if (!dust) return;
  const n = Math.round((w < 600 ? 18 : 34) * dust);
  c.save();
  c.globalCompositeOperation = 'screen';
  for (let i = 0; i < n; i++) {
    const seed = scatter(i * 15.7);
    const fx =
      scatter(i * 11.7) * w + Math.sin(t * (0.36 + seed * 0.35) + i * 2.1) * (24 + seed * 32);
    const rise = ((t * (10 + seed * 12) + i * 71) % (h + 80)) - 40;
    const fy = h - rise;
    const glow = Math.pow(0.5 + 0.5 * Math.sin(t * (1.2 + seed * 1.4) + i * 3.7), 2.5);
    const gold = i % 2 === 0;
    halo(
      c,
      fx,
      fy,
      gold ? 14 : 11,
      gold ? 14 : 11,
      gold ? 'rgba(245, 200, 107, ' + glow * 0.42 + ')' : 'rgba(98, 208, 255, ' + glow * 0.36 + ')'
    );
    disc(c, fx, fy, 1.05, gold ? '#fff0c4' : '#d2f2ff');
  }
  c.restore();
}

/** Subtle radial day-arc ring surrounding the lotus driven strictly by real Health_Daily_Metrics.
 * @param {Brush} c @param {number} cx @param {number} cy @param {number} r @param {HealthArc|null} healthArc */
function drawRealDayArc(c, cx, cy, r, healthArc) {
  if (!healthArc) return;
  const hasSteps = healthArc.hourlySteps && healthArc.hourlySteps.length > 0;
  const hasSleep = Boolean(healthArc.sleepStart && healthArc.sleepEnd);
  if (!hasSteps && !hasSleep) return;
  c.save();
  c.strokeStyle = 'rgba(182, 214, 255, 0.11)';
  c.lineWidth = 0.75;
  c.beginPath();
  c.arc(cx, cy, r, 0, TAU);
  c.stroke();
  const parseHour = (/** @type {string} */ iso) => {
    const m = iso.match(/T(\d{2}):(\d{2})/);
    return m ? Number(m[1]) + Number(m[2]) / 60 : null;
  };
  if (hasSleep) {
    const h0 = parseHour(healthArc.sleepStart);
    const h1 = parseHour(healthArc.sleepEnd);
    if (h0 !== null && h1 !== null) {
      c.strokeStyle = 'rgba(128, 208, 255, 0.42)';
      c.lineWidth = 1.8;
      c.beginPath();
      c.arc(
        cx,
        cy,
        r,
        (h0 / 24) * TAU - Math.PI * 0.5,
        ((h1 < h0 ? h1 + 24 : h1) / 24) * TAU - Math.PI * 0.5
      );
      c.stroke();
    }
  }
  if (hasSteps) {
    const maxS = Math.max(1, ...healthArc.hourlySteps.map((s) => s.steps));
    for (const s of healthArc.hourlySteps) {
      const a = ((s.hour + 0.5) / 24) * TAU - Math.PI * 0.5;
      const ratio = s.steps / maxS;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      halo(
        c,
        px,
        py,
        5 + ratio * 7,
        5 + ratio * 7,
        'rgba(245, 200, 107, ' + (0.2 + ratio * 0.42) + ')'
      );
      disc(c, px, py, 1.3 + ratio * 1.1, '#ffe6ab');
    }
  }
  c.restore();
}

/** Delicate guiding living light mote (calm warm-ivory firefly with silky fading trail).
 * @param {Brush} c @param {Array<{x:number,y:number}>} trail @param {number} t @param {boolean} focused */
function drawGuideWisp(c, trail, t, focused) {
  if (trail.length < 2) return;
  const head = trail[trail.length - 1];
  c.save();
  c.globalCompositeOperation = 'screen';
  for (let i = 1; i < trail.length; i++) {
    const p0 = trail[i - 1];
    const p1 = trail[i];
    const u = i / (trail.length - 1);
    c.strokeStyle =
      'rgba(' +
      (focused ? '255,222,148' : '152,224,255') +
      ',' +
      u * u * (focused ? 0.56 : 0.34) +
      ')';
    c.lineWidth = (focused ? 2.4 : 1.7) * u;
    c.beginPath();
    c.moveTo(p0.x, p0.y);
    c.lineTo(p1.x, p1.y);
    c.stroke();
  }
  const breath = 1 + 0.14 * Math.sin(t * 2.8);
  halo(
    c,
    head.x,
    head.y,
    (focused ? 22 : 16) * breath,
    (focused ? 22 : 16) * breath,
    focused ? 'rgba(255,214,128,0.48)' : 'rgba(116,208,255,0.42)'
  );
  disc(c, head.x, head.y, focused ? 2.4 : 1.9, '#fff7e0');
  c.restore();
}

/** Curved luminous golden spark flight when a user logs an observation.
 * @param {Brush} c @param {number} t @param {EvidenceFlight[]} flights */
function drawFlights(c, t, flights) {
  if (!flights.length) return;
  c.save();
  c.globalCompositeOperation = 'screen';
  for (let i = flights.length - 1; i >= 0; i--) {
    const f = flights[i];
    const p = (t - f.born) / 1.05;
    if (p < 0 || p > 1) continue;
    const e = 1 - Math.pow(1 - p, 3);
    const mx = (f.sx + f.tx) * 0.5;
    const my = Math.min(f.sy, f.ty) - 95;
    const x = (1 - e) * (1 - e) * f.sx + 2 * (1 - e) * e * mx + e * e * f.tx;
    const y = (1 - e) * (1 - e) * f.sy + 2 * (1 - e) * e * my + e * e * f.ty;
    halo(c, x, y, 24, 24, 'hsla(' + f.hue + ',92%,74%,' + (1 - p) * 0.62 + ')');
    disc(c, x, y, 2.4, '#fff8e2');
  }
  c.restore();
}

/** Stardust & Bioluminescent Living Lotus Sanctuary Renderer (zero dependencies).
 * @param {Brush} c @param {number} w @param {number} h @param {number} time
 * @param {SkyState} _sky @param {LivingSignals} signals @param {HTMLElement[]} _orbs
 * @param {number} dust @param {number} depth @param {number} pulse
 * @param {CameraState} cam @param {WaterRipple[]} ripples @param {EvidenceFlight[]} flights @param {HealthArc|null} healthArc
 * @param {Array<{x:number,y:number}>} [guideTrail] @param {number} [_guideHue] @param {boolean} [guideFocused] @param {boolean} [hasWebGL] */
export function landscape(
  c,
  w,
  h,
  time,
  _sky,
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
  guideFocused = false,
  hasWebGL = false
) {
  const prefs = document.documentElement.dataset;
  const flow = prefs.organic === 'false' ? 0 : time;

  c.clearRect(0, 0, w, h);
  c.save();

  // Fallback deep sapphire-obsidian cosmic backdrop when WebGL2 is absent
  if (!hasWebGL) {
    const bg = c.createRadialGradient(w * 0.5, h * 0.66, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.9);
    bg.addColorStop(0, '#0f2854');
    bg.addColorStop(0.45, '#07142e');
    bg.addColorStop(1, '#020612');
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
  }

  if (Math.abs(cam.zoom - 1) > 0.002) {
    c.translate(w * 0.5, h * 0.49);
    c.scale(cam.zoom, cam.zoom);
    c.translate(-w * 0.5, -h * 0.49);
  }

  const lotusX = w * 0.5;
  const lotusY = h * 0.49 - depth * h * 0.08;
  const lotusSize = Math.min(w * 0.3, h * 0.166, 190);
  const phase = prefs.sky === 'cinematic' ? 'dusk' : _sky.phase;
  const warm = phase === 'dusk' || phase === 'dawn',
    night = phase === 'night';
  const line = h * 0.71,
    lightX = w * (phase === 'dusk' ? 0.75 : phase === 'dawn' ? 0.24 : 0.52);
  const band = c.createLinearGradient(0, 0, 0, line);
  band.addColorStop(0, night ? '#04071700' : warm ? '#241d5426' : '#1869a346');
  band.addColorStop(0.6, night ? '#11324929' : warm ? '#58346b52' : '#27619261');
  band.addColorStop(0.94, night ? '#13426970' : warm ? '#c767578a' : '#499fbd91');
  band.addColorStop(1, night ? '#538ab67a' : warm ? '#ffb068c9' : '#9fc9ddc4');
  c.fillStyle = band;
  c.fillRect(0, 0, w, line);
  halo(c, lightX, line, w * 0.45, h * 0.16, warm ? '#ff956790' : '#80d6ff50');
  if (prefs.mandala !== 'false') {
    c.save();
    c.translate(lotusX, lotusY);
    c.rotate(flow * 0.028);
    c.strokeStyle = 'rgba(255,214,158,.26)';
    c.lineWidth = 0.7;
    for (let i = 0; i < 16; i++) {
      c.rotate(TAU / 16);
      c.beginPath();
      c.moveTo(0, -lotusSize * 0.84);
      c.quadraticCurveTo(lotusSize * 0.31, -lotusSize * 1.02, 0, -lotusSize * 1.23);
      c.quadraticCurveTo(-lotusSize * 0.31, -lotusSize * 1.02, 0, -lotusSize * 0.84);
      c.stroke();
      disc(c, 0, -lotusSize * 1.25, 1.05, '#ffdb9aa1');
    }
    c.restore();
  }
  if (dust) {
    drawStarfield(c, w, h, flow, cam, dust);
    pollen(c, w, h, lotusY, flow, dust, signals.coverage.ratio);
    drawFireflies(c, w, h, flow, dust * 0.55);
  }
  drawLivingLotus(c, lotusX, lotusY, lotusSize, flow, signals, pulse);
  drawRealDayArc(c, lotusX, lotusY, lotusSize * 1.24, healthArc);

  shoreline(c, w, h, line, phase);
  reflectLake(
    c,
    w,
    h,
    line,
    prefs.water === 'false' ? 0 : time,
    phase,
    lightX,
    prefs.water === 'false' ? [] : ripples
  );
  // Short glints stay sharp over the lower-resolution reflected sky.
  c.save();
  const waveTime = prefs.water === 'false' ? 0 : time;
  c.fillStyle = warm ? '#ffdb9c' : '#a1e5ff';
  for (let i = 0; i < (w < 600 ? 270 : 630); i++) {
    const z = scatter(i * 6.7) ** 1.55;
    const sx = w * scatter(i * 1.5) + 5 * Math.sin(waveTime + i);
    const sy = line + 2 + (h - line) * z + 1.7 * Math.sin(waveTime * 1.35 + z * 60);
    const shine = Math.exp(-Math.abs(sx - lightX) / (18 + z * w * 0.13));
    const glint = 0.5 + 0.5 * Math.sin(waveTime * 1.8 + i + sx * 0.043 + z * 52);
    c.globalAlpha = (0.12 + 0.78 * shine) * glint * glint * (1 - z * 0.8);
    c.fillRect(sx, sy, (3 + z * 18) * (0.5 + glint), 0.62 + z * 0.55);
  }
  c.restore();
  // Light spray follows ballistic arcs at the point of contact.

  for (let i = ripples.length - 1; i >= 0; i--) {
    const rp = ripples[i];
    const age = time - rp.born;
    if (age < 0 || age > 2.0 || prefs.water === 'false') continue;
    if (dust && rp.y >= line && age < 0.8) {
      for (let n = 0; n < 16; n++) {
        const lift = 42 + scatter(n) * 87,
          y = age * (175 * age - lift);
        if (y < 0)
          disc(
            c,
            rp.x + (scatter(n * 2.3) - 0.5) * 120 * age,
            rp.y + y,
            0.55 + scatter(n) * 0.9,
            '#bce8ffaf'
          );
      }
    }
    const p = age / 2.0;
    const rr = 4 + age * 64;
    c.strokeStyle = 'rgba(130, 218, 255, ' + (1 - p) * 0.34 + ')';
    c.lineWidth = Math.max(0.5, 1.3 - p * 0.8);
    c.beginPath();
    c.ellipse(rp.x, rp.y, rr, rp.y >= line ? rr * 0.21 : rr, 0, 0, TAU);
    c.stroke();
  }

  c.restore();

  if (!dust) return;
  drawFlights(c, time, flights);
  drawGuideWisp(c, guideTrail, time, guideFocused);
}
