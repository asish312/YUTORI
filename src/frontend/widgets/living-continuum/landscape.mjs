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

/** Graceful flowing golden & sapphire stardust ribbons arcing symmetrically behind the Lotus.
 * @param {Brush} c @param {number} cx @param {number} cy @param {number} r @param {number} t @param {number} ratio */
function drawAuraRibbons(c, cx, cy, r, t, ratio) {
  c.save();
  c.globalCompositeOperation = 'screen';
  // Golden crown-halo arcs evoking serene cosmic scale
  for (let ring = 0; ring < 3; ring++) {
    const rr = r * (1.28 + ring * 0.34);
    const drift = t * (0.045 + ring * 0.014) * (ring % 2 ? -1 : 1);
    const alpha = (0.08 + ratio * 0.06) * (1 - ring * 0.22);
    c.strokeStyle =
      ring === 1 ? 'rgba(104, 204, 255, ' + alpha + ')' : 'rgba(245, 200, 107, ' + alpha + ')';
    c.lineWidth = 0.85;
    c.setLineDash([4 + ring * 2, 14 + ring * 8]);
    c.lineDashOffset = -t * (6 + ring * 3);
    c.beginPath();
    c.ellipse(cx, cy, rr, rr * 0.72, Math.sin(drift) * 0.08, 0, TAU);
    c.stroke();
  }
  c.setLineDash([]);

  // Orbiting stardust filament particles sweeping gently around the sanctuary
  const n = 96;
  for (let i = 0; i < n; i++) {
    const seed = scatter(i * 11.3);
    const arm = i % 2 === 0 ? 1 : -1;
    const baseAngle = seed * TAU + t * (0.08 + seed * 0.06) * arm;
    const dist = r * (0.72 + scatter(i * 5.9) * 1.68) + Math.sin(t * 0.55 + i) * 14;
    const px = cx + Math.cos(baseAngle) * dist;
    const py = cy + Math.sin(baseAngle) * dist * 0.62 - Math.abs(Math.sin(baseAngle)) * 12;
    const pulse = 0.45 + 0.55 * Math.sin(t * (1.4 + seed * 1.6) + i * 1.9);
    const gold = i % 3 === 0;
    const col = gold ? '245, 200, 107' : '112, 212, 255';
    c.globalAlpha = (0.16 + ratio * 0.24) * pulse;
    if (i % 6 === 0) halo(c, px, py, 10, 10, 'rgba(' + col + ', 0.42)');
    disc(c, px, py, gold ? 1.35 : 1.05, gold ? '#ffe7ad' : '#c6ecff');
  }
  c.restore();
}

/** Procedural Bioluminescent Lotus of Light — blooms gently from real recorded observations.
 * Every recorded activity wakes a petal with sapphire-cyan & warm gold bioluminescence.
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

  // Helper to paint one translucent bioluminescent petal with luminous rim & spine
  /** @param {number} angle @param {number} len @param {number} wid @param {number} lit @param {boolean} golden */
  function petal(angle, len, wid, lit, golden) {
    c.save();
    c.rotate(angle);
    const body = c.createLinearGradient(0, 0, 0, -len);
    if (golden) {
      body.addColorStop(0, 'rgba(245, 200, 107, ' + (0.05 + lit * 0.24) + ')');
      body.addColorStop(0.55, 'rgba(130, 214, 255, ' + (0.06 + lit * 0.28) + ')');
      body.addColorStop(1, 'rgba(255, 240, 198, ' + (0.1 + lit * 0.42) + ')');
    } else {
      body.addColorStop(0, 'rgba(14, 48, 106, ' + (0.08 + lit * 0.18) + ')');
      body.addColorStop(0.6, 'rgba(56, 168, 245, ' + (0.08 + lit * 0.24) + ')');
      body.addColorStop(1, 'rgba(182, 238, 255, ' + (0.12 + lit * 0.34) + ')');
    }
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(-wid, -len * 0.34, -wid * 0.68, -len * 0.8, 0, -len);
    c.bezierCurveTo(wid * 0.68, -len * 0.8, wid, -len * 0.34, 0, 0);
    c.closePath();
    c.fillStyle = body;
    c.fill();

    c.strokeStyle = golden
      ? 'rgba(255, 224, 150, ' + (0.14 + lit * 0.46) + ')'
      : 'rgba(142, 224, 255, ' + (0.1 + lit * 0.36) + ')';
    c.lineWidth = golden ? 1.05 : 0.78;
    c.stroke();

    // Subtle luminous central vein
    const vein = c.createLinearGradient(0, -len * 0.12, 0, -len * 0.92);
    vein.addColorStop(0, 'rgba(255, 244, 210, 0)');
    vein.addColorStop(0.65, 'rgba(220, 244, 255, ' + (0.1 + lit * 0.32) + ')');
    vein.addColorStop(1, 'rgba(255, 244, 210, 0)');
    c.strokeStyle = vein;
    c.lineWidth = 0.65;
    c.beginPath();
    c.moveTo(0, -len * 0.1);
    c.lineTo(0, -len * 0.92);
    c.stroke();
    c.restore();
  }

  // Outer sacred petal ring (12 petals — softly fanned horizontally like a lotus on cosmic water)
  const outer = 12;
  for (let i = 0; i < outer; i++) {
    const a = (i / outer) * TAU + Math.sin(t * 0.25 + i) * 0.015;
    const isLit = i < Math.round((observed / total) * outer);
    petal(a, size * 0.96, size * 0.34, isLit ? 0.95 : 0.25, isLit && i % 3 === 0);
  }

  // Inner golden-cyan crown (8 petals — rises softly around the living heart)
  const inner = 8;
  for (let i = 0; i < inner; i++) {
    const a = (i / inner) * TAU + TAU / 16 - Math.sin(t * 0.32) * 0.025;
    const isLit = i < Math.round((observed / total) * inner);
    petal(a, size * 0.68, size * 0.26, isLit ? 1.0 : 0.34, true);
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
        (Math.max(h0 + 0.3, h1) / 24) * TAU - Math.PI * 0.5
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
    c.translate(w * 0.5, h * 0.55);
    c.scale(cam.zoom, cam.zoom);
    c.translate(-w * 0.5, -h * 0.55);
  }

  const lotusX = w * 0.5;
  const lotusY = h * 0.53 - depth * h * 0.08;
  const lotusSize = Math.min(w * 0.26, h * 0.26, 210);
  const ratio = Math.max(
    0.1,
    Math.min(1, signals.coverage.observed / Math.max(1, signals.coverage.total))
  );

  // When WebGL2 renders the 3D Fibonacci Particle Sphere + Lotus core, keep the 2D overlay
  // crisp and unobstructed (fallback paints the full 2D starfield & lotus when WebGL2 is absent).
  if (!hasWebGL) {
    drawStarfield(c, w, h, flow, cam, dust);
    drawAuraRibbons(c, lotusX, lotusY, lotusSize, flow, ratio);
    drawLivingLotus(c, lotusX, lotusY, lotusSize, flow, signals, pulse);
  }
  drawRealDayArc(c, lotusX, lotusY, lotusSize * 1.48, healthArc);
  drawFireflies(c, w, h, flow, dust * (hasWebGL ? 0.45 : 1));

  // Subtle bioluminescent energy ripples wherever user taps/touches the sanctuary
  for (let i = ripples.length - 1; i >= 0; i--) {
    const rp = ripples[i];
    const age = time - rp.born;
    if (age < 0 || age > 2.0) continue;
    const p = age / 2.0;
    const rr = 4 + age * 64;
    c.strokeStyle = 'rgba(130, 218, 255, ' + (1 - p) * 0.34 + ')';
    c.lineWidth = Math.max(0.5, 1.3 - p * 0.8);
    c.beginPath();
    c.arc(rp.x, rp.y, rr, 0, TAU);
    c.stroke();
  }

  c.restore();

  drawFlights(c, time, flights);
  drawGuideWisp(c, guideTrail, time, guideFocused);
}
