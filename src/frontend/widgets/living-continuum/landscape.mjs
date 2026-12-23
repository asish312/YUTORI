import { scatter, disc, halo } from './first-light.mjs';

/** @typedef {import('../living-horizon/signals.mjs').LivingSignals} LivingSignals */
/** @typedef {import('../../../contracts/api.mjs').Snapshot['healthArc']} HealthArc */
/** @typedef {CanvasRenderingContext2D} Brush */

/** @typedef {{daylight:number,phase:string,illumination:number,label:string,illustrative:boolean,sun?:{x:number,y:number,up:number,elevation:number},moon?:{x:number,y:number,up:number,elevation:number}}} SkyState */
/** @typedef {{zoom:number,tiltX:number,tiltY:number,pointerX:number,pointerY:number,pointerActive:boolean}} CameraState */
/** @typedef {{x:number,y:number,born:number}} WaterRipple */
/** @typedef {{sx:number,sy:number,tx:number,ty:number,hue:number,born:number}} EvidenceFlight */

const TAU = Math.PI * 2;

/** @param {number} x */
function terrain(x) {
  const n = Math.floor(x);
  return scatter(n) + (scatter(n + 1) - scatter(n)) * (x - n);
}

/** @type {Path2D[]} */
const peaks = [];
function createRidge(/** @type {number} */ k) {
  const path = new Path2D();
  path.moveTo(-0.15, 0.2);
  for (let i = 0; i <= 1440; i++) {
    const u = i / 1440;
    const z = u * 8 + k * 44;
    const profile =
      0.56 * terrain(z) +
      0.25 * terrain(z * 2.8) +
      0.12 * terrain(z * 8) +
      0.05 * terrain(z * 22) +
      0.02 * terrain(z * 73);
    const coast = Math.pow(Math.abs(2 * u - 1), 1.9);
    const rise = (0.1 + 0.23 * coast) * (1 - k * 0.19) * profile - 0.008 * k;
    path.lineTo(u * 1.3 - 0.15, -Math.max(0, rise));
  }
  path.lineTo(1.15, 0.2);
  return path;
}

/** @param {Brush} c @param {number} w @param {number} h @param {number} line @param {number} sunX @param {number} light @param {string} phase @param {CameraState} cam */
function ridges(c, w, h, line, sunX, light, phase, cam) {
  const scaleY = Math.min(w * 0.72, h);
  const duskColors = [
    ['#54416d', '#9e7c9d'],
    ['#302952', '#644f7e'],
    ['#161b3a', '#313763'],
    ['#090e22', '#101830']
  ];
  const dayColors = [
    ['#7595bf', '#adc5e0'],
    ['#4f729c', '#7c9dc2'],
    ['#2b4a70', '#486c92'],
    ['#122742', '#1f3b5c']
  ];
  const nightColors = [
    ['#20294c', '#455078'],
    ['#141b39', '#2b345c'],
    ['#0b1229', '#172242'],
    ['#050a18', '#091124']
  ];
  const palette =
    phase === 'day' ? dayColors : phase === 'dawn' || phase === 'dusk' ? duskColors : nightColors;
  for (let k = 0; k < 4; k++) {
    peaks[k] ??= createRidge(k);
    const parallax = (k + 1) * 9;
    c.save();
    c.translate(cam.tiltX * parallax, line + cam.tiltY * (k + 1) * 2.5);
    c.scale(w * (0.98 + k * 0.02), scaleY);
    const g = c.createLinearGradient(0, -0.14, 0, 0);
    g.addColorStop(0, palette[k][0]);
    g.addColorStop(1, palette[k][1]);
    c.fillStyle = g;
    c.fill(peaks[k]);
    if (k < 3) {
      halo(
        c,
        sunX / w,
        0,
        0.3,
        0.16,
        phase === 'dusk' || phase === 'dawn'
          ? 'rgba(255,168,108,0.22)'
          : light > 0.45
            ? 'rgba(205,232,255,0.16)'
            : 'rgba(130,175,245,0.12)'
      );
    }
    c.restore();
  }
}

/** Dispersing valley mist layers (strongest in morning/dawn, subtle at twilight).
 * @param {Brush} c @param {number} w @param {number} h @param {number} line @param {number} t @param {number} strength */
function valleyMist(c, w, h, line, t, strength) {
  if (strength <= 0.02) return;
  c.save();
  for (let i = 0; i < 4; i++) {
    const drift = ((t * (7 + i * 2.8) + i * w * 0.31) % (w * 1.5)) - w * 0.25;
    const my = line - (8 + i * 14);
    const mw = w * (0.42 + (i % 2) * 0.24);
    const mh = 22 + i * 12;
    halo(
      c,
      drift,
      my,
      mw,
      mh,
      'rgba(225,236,255,' + strength * (0.09 + 0.05 * Math.sin(t * 0.25 + i)) + ')'
    );
  }
  c.restore();
}

/** Soft drifting sunlit clouds (visible in daylight, dawn, and dusk).
 * @param {Brush} c @param {number} w @param {number} h @param {number} line @param {number} t @param {string} phase */
function clouds(c, w, h, line, t, phase) {
  if (phase === 'night') return;
  const warmth =
    phase === 'dawn' ? '255,204,174' : phase === 'dusk' ? '255,168,136' : '242,248,255';
  const alpha = phase === 'day' ? 0.22 : 0.16;
  c.save();
  for (let i = 0; i < 6; i++) {
    const u = (scatter(i * 19.3) + t * (0.004 + i * 0.0011)) % 1.3;
    const cx = (u - 0.15) * w;
    const cy = line * (0.16 + scatter(i * 7.7) * 0.38);
    const rx = w * (0.09 + scatter(i * 3.1) * 0.09);
    const ry = h * (0.018 + scatter(i * 4.3) * 0.02);
    halo(c, cx, cy, rx, ry, 'rgba(' + warmth + ',' + alpha + ')');
    halo(
      c,
      cx + rx * 0.38,
      cy + ry * 0.2,
      rx * 0.65,
      ry * 0.85,
      'rgba(' + warmth + ',' + alpha * 0.75 + ')'
    );
    halo(
      c,
      cx - rx * 0.35,
      cy + ry * 0.28,
      rx * 0.55,
      ry * 0.7,
      'rgba(' + warmth + ',' + alpha * 0.65 + ')'
    );
  }
  c.restore();
}

/** Subtle Milky Way dust band & delicate rotating constellations at night/twilight.
 * @param {Brush} c @param {number} w @param {number} h @param {number} line @param {number} t @param {number} alpha @param {CameraState} cam */
function nightSky(c, w, h, line, t, alpha, cam) {
  if (alpha <= 0.02) return;
  c.save();
  // Diagonal Milky Way glow band
  c.save();
  c.translate(w * 0.56 + cam.tiltX * 5, h * 0.3 + cam.tiltY * 3);
  c.rotate(-0.46 + t * 0.0012);
  halo(c, 0, 0, w * 0.62, h * 0.16, 'rgba(130,148,255,' + alpha * 0.16 + ')');
  halo(c, -w * 0.12, h * 0.02, w * 0.32, h * 0.09, 'rgba(220,160,255,' + alpha * 0.12 + ')');
  halo(c, w * 0.14, -h * 0.01, w * 0.28, h * 0.08, 'rgba(110,218,255,' + alpha * 0.12 + ')');
  c.restore();

  // Delicate fixed constellation figures (hair-thin starlight lines)
  const figs = [
    [
      [0.64, 0.18],
      [0.68, 0.21],
      [0.73, 0.19],
      [0.75, 0.25],
      [0.71, 0.28],
      [0.66, 0.24]
    ],
    [
      [0.24, 0.22],
      [0.29, 0.19],
      [0.34, 0.24],
      [0.31, 0.3]
    ]
  ];
  for (const fig of figs) {
    c.strokeStyle = 'rgba(186,214,255,' + alpha * 0.22 + ')';
    c.lineWidth = 0.65;
    c.beginPath();
    fig.forEach(([fx, fy], idx) => {
      const x = fx * w + cam.tiltX * 7;
      const y = fy * line + cam.tiltY * 4;
      if (idx === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    });
    c.stroke();
    fig.forEach(([fx, fy], idx) => {
      const x = fx * w + cam.tiltX * 7;
      const y = fy * line + cam.tiltY * 4;
      const tw = 0.72 + 0.28 * Math.sin(t * 1.4 + idx * 2.1);
      c.globalAlpha = alpha * tw;
      halo(c, x, y, 7, 7, 'rgba(196,226,255,0.4)');
      disc(c, x, y, 1.35, '#fffdf7');
    });
  }
  c.globalAlpha = 1;

  // Rare natural shooting meteor (once every ~16s)
  const cycle = Math.floor(t / 16);
  const f = (t % 16) / 1.35;
  if (f < 1 && alpha > 0.35) {
    const x0 = w * (0.18 + scatter(cycle * 9.1) * 0.68);
    const y0 = line * (0.08 + scatter(cycle * 4.7) * 0.28);
    const x1 = x0 + 135 * f;
    const y1 = y0 + 54 * f;
    const mg = c.createLinearGradient(x1, y1, x1 - 78, y1 - 31);
    mg.addColorStop(0, 'rgba(255,250,235,' + alpha * Math.sin(f * Math.PI) * 0.92 + ')');
    mg.addColorStop(1, 'rgba(140,196,255,0)');
    c.strokeStyle = mg;
    c.lineWidth = 1.45;
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x1 - 78, y1 - 31);
    c.stroke();
    disc(c, x1, y1, 1.6, 'rgba(255,255,244,' + alpha * Math.sin(f * Math.PI) + ')');
  }
  c.restore();
}

/** Accurate illuminated Moon crescent with subtle earthshine.
 * @param {Brush} c @param {number} x @param {number} y @param {number} r @param {number} illum @param {number} alpha */
function drawMoon(c, x, y, r, illum, alpha) {
  if (alpha <= 0.04) return;
  c.save();
  c.globalAlpha = alpha;
  halo(c, x, y, r * 4.4, r * 4.4, 'rgba(182,216,255,0.22)');
  halo(c, x, y, r * 2.0, r * 2.0, 'rgba(220,236,255,0.34)');
  // Earthshine base disc
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fillStyle = '#182440';
  c.fill();
  // Illuminated fraction clipped to Moon sphere
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.clip();
  const mg = c.createRadialGradient(x - r * 0.25, y - r * 0.2, r * 0.1, x, y, r * 1.1);
  mg.addColorStop(0, '#fffdf4');
  mg.addColorStop(0.62, '#dce7f7');
  mg.addColorStop(1, '#9ab2d4');
  c.fillStyle = mg;
  const k = Math.max(0.02, Math.min(1, illum));
  c.beginPath();
  c.arc(x, y, r, -Math.PI / 2, Math.PI / 2);
  c.ellipse(x, y, Math.abs(1 - 2 * k) * r, r, 0, Math.PI / 2, -Math.PI / 2, k < 0.5);
  c.closePath();
  c.fill();
  // Subtle lunar maria shading
  c.globalAlpha = alpha * 0.14;
  disc(c, x + r * 0.18, y - r * 0.12, r * 0.28, '#556988');
  disc(c, x - r * 0.2, y + r * 0.22, r * 0.22, '#556988');
  c.restore();
  c.restore();
}

/** Procedural ringed gas giant for First Light cinematic horizon mode.
 * @param {Brush} c @param {number} x @param {number} y @param {number} r @param {number} alpha */
function drawRingedPlanet(c, x, y, r, alpha) {
  if (alpha <= 0.04) return;
  const tilt = -0.34;
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  c.globalAlpha = alpha;

  const paintRings = (/** @type {boolean} */ front) => {
    for (let i = 0; i < 18; i++) {
      const f = i / 18;
      if (f > 0.58 && f < 0.67) continue; // Cassini division
      const rr = r * (1.36 + f * 0.92);
      const ry = rr * 0.26;
      c.beginPath();
      c.ellipse(0, 0, rr, ry, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
      c.strokeStyle =
        f < 0.25
          ? 'rgba(204,186,158,0.22)'
          : f > 0.72
            ? 'rgba(232,216,188,0.34)'
            : 'rgba(248,224,182,0.52)';
      c.lineWidth = Math.max(0.8, r * 0.038);
      c.stroke();
    }
  };

  paintRings(false);
  halo(c, 0, 0, r * 1.9, r * 1.9, 'rgba(255,216,162,0.16)');
  const body = c.createRadialGradient(-r * 0.35, -r * 0.3, r * 0.1, 0, 0, r);
  body.addColorStop(0, '#f4dec0');
  body.addColorStop(0.45, '#c9a67d');
  body.addColorStop(0.82, '#5a4d5c');
  body.addColorStop(1, '#15192e');
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  c.fillStyle = body;
  c.fill();
  // Subtle equatorial bands
  c.save();
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  c.clip();
  for (let b = -3; b <= 3; b++) {
    c.fillStyle = b % 2 === 0 ? 'rgba(255,240,210,0.09)' : 'rgba(60,42,48,0.14)';
    c.fillRect(-r, b * r * 0.24, r * 2, r * 0.13);
  }
  c.restore();
  paintRings(true);
  c.restore();
}

/** @param {Brush} c @param {number} w @param {number} h @param {number} t @param {number} power */
function aurora(c, w, h, t, power) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (const side of [-1, 1]) {
    const sway = 0.08 * Math.sin(t * 0.35 + side);
    c.save();
    if (side === 1) {
      c.translate(w, 0);
      c.scale(-1, 1);
    }
    const hue = side === 1 ? 268 : 178;
    for (let j = 0; j < 26; j++) {
      const v = j / 26;
      c.beginPath();
      c.moveTo(-w * 0.12, h * (0.2 + side * 0.1 + v * 0.22));
      c.bezierCurveTo(
        w * (0.22 + v * 0.15),
        h * (0.68 + sway),
        w * (0.04 + v * 0.04),
        h * (0.55 + sway),
        w * 0.44,
        h * (0.86 - v * 0.12)
      );
      c.lineWidth = j % 7 === 0 ? 0.75 : 2 + v * v * 34;
      c.strokeStyle =
        'hsla(' + (hue + v * 28) + ',88%,66%,' + power * (j % 7 === 0 ? 0.14 : 0.018) + ')';
      c.stroke();
    }
    c.restore();
  }
  c.restore();
}

/** Natural wildlife: birds (dawn/dusk), butterflies (day), fireflies (dusk/night).
 * @param {Brush} c @param {number} w @param {number} h @param {number} line @param {number} t @param {string} phase @param {number} dust */
function wildlife(c, w, h, line, t, phase, dust) {
  if (!dust) return;
  c.save();
  if (phase === 'dawn' || phase === 'dusk') {
    // Distant serene bird silhouettes gliding across horizon
    const dir = phase === 'dawn' ? 1 : -1;
    c.strokeStyle = phase === 'dawn' ? 'rgba(28,22,44,0.58)' : 'rgba(18,14,34,0.68)';
    c.lineWidth = 1.25;
    for (let i = 0; i < 6; i++) {
      const progress = ((t * (0.018 + (i % 3) * 0.004) + i * 0.14) % 1.2) - 0.1;
      const bx = (dir > 0 ? progress : 1 - progress) * w;
      const by = line * (0.42 + (i % 3) * 0.09) + Math.sin(t * 1.1 + i * 1.7) * 9;
      const wing = Math.sin(t * (5.2 + i * 0.5) + i) * 4.5;
      const span = 6 + (i % 2) * 3;
      c.beginPath();
      c.moveTo(bx - span, by + wing);
      c.quadraticCurveTo(bx - span * 0.4, by - 2.5, bx, by);
      c.quadraticCurveTo(bx + span * 0.4, by - 2.5, bx + span, by + wing);
      c.stroke();
    }
  }
  if (phase === 'day') {
    // Delicate drifting butterflies near foreground shoreline
    for (let i = 0; i < 4; i++) {
      const bx = w * (0.14 + ((scatter(i * 5.2) + Math.sin(t * 0.18 + i) * 0.08 + 1) % 0.72));
      const by =
        line + (h - line) * (0.28 + 0.25 * scatter(i * 8.1)) + Math.sin(t * 1.6 + i * 2) * 18;
      const flap = Math.abs(Math.sin(t * 9.5 + i * 1.9));
      c.save();
      c.translate(bx, by);
      c.fillStyle = i % 2 === 0 ? 'rgba(255,232,174,0.68)' : 'rgba(176,226,255,0.68)';
      c.beginPath();
      c.ellipse(-3 * flap, 0, 3.5 * flap + 0.6, 2.2, -0.3, 0, TAU);
      c.ellipse(3 * flap, 0, 3.5 * flap + 0.6, 2.2, 0.3, 0, TAU);
      c.fill();
      c.restore();
    }
  }
  if (phase === 'dusk' || phase === 'night') {
    // Ascending bioluminescent fireflies over shoreline reeds
    c.globalCompositeOperation = 'lighter';
    const count = Math.round((phase === 'night' ? 24 : 16) * dust);
    for (let i = 0; i < count; i++) {
      const fx = scatter(i * 11.7) * w + Math.sin(t * (0.55 + scatter(i) * 0.6) + i) * 28;
      const fy =
        line +
        (h - line) * (0.06 + scatter(i * 3.9) * 0.78) -
        ((t * (5 + scatter(i * 2.1) * 7) + i * 17) % 62);
      const glow = Math.pow(
        0.5 + 0.5 * Math.sin(t * (1.8 + scatter(i * 6.3) * 2.2) + i * 4.1),
        2.2
      );
      const col = i % 4 === 0 ? 'rgba(130,236,255,' : 'rgba(255,222,126,';
      halo(c, fx, fy, 9 + glow * 8, 9 + glow * 8, col + glow * 0.42 + ')');
      disc(c, fx, fy, 1.0 + glow * 1.1, col + (0.4 + glow * 0.6) + ')');
    }
  }
  c.restore();
}

/** Wind-swaying silhouette shoreline reeds framing left & right edges for 3D depth.
 * @param {Brush} c @param {number} w @param {number} h @param {number} t @param {CameraState} cam @param {string} phase */
function foregroundReeds(c, w, h, t, cam, phase) {
  c.save();
  const baseFill = phase === 'day' ? 'rgba(12,26,38,0.82)' : 'rgba(4,8,18,0.92)';
  c.strokeStyle = baseFill;
  c.lineCap = 'round';
  const shiftX = cam.tiltX * 22;
  const shiftY = cam.tiltY * 8;
  const drawCluster = (/** @type {number} */ originX, /** @type {number} */ dir) => {
    for (let i = 0; i < 11; i++) {
      const x = originX + dir * (i * 11 + scatter(i * 3.7) * 8) + shiftX;
      const height = (46 + scatter(i * 9.3) * 86) * (1 - i / 16);
      const sway = Math.sin(t * (0.9 + scatter(i * 2.3) * 0.5) + i * 0.7) * (6 + i * 0.8);
      c.lineWidth = 1.4 + (1 - i / 13) * 1.8;
      c.beginPath();
      c.moveTo(x, h + 6 + shiftY);
      c.quadraticCurveTo(
        x + sway * 0.5,
        h - height * 0.5 + shiftY,
        x + sway + dir * 10,
        h - height + shiftY
      );
      c.stroke();
      if (i % 3 === 0) {
        c.fillStyle = phase === 'day' ? 'rgba(18,36,48,0.85)' : 'rgba(8,12,26,0.94)';
        c.beginPath();
        c.ellipse(x + sway + dir * 8, h - height + 10 + shiftY, 2.3, 8.5, sway * 0.018, 0, TAU);
        c.fill();
      }
    }
  };
  drawCluster(10, 1);
  drawCluster(w - 10, -1);
  c.restore();
}

/** Real-day Solar Arc driven strictly by live Health_Daily_Metrics timestamps (zero invented times!).
 * @param {Brush} c @param {number} w @param {number} line @param {HealthArc|null} healthArc @param {number} t */
function drawRealDayArc(c, w, line, healthArc, t) {
  if (!healthArc) return;
  const hasSteps = healthArc.hourlySteps && healthArc.hourlySteps.length > 0;
  const hasSleep = Boolean(healthArc.sleepStart && healthArc.sleepEnd);
  if (!hasSteps && !hasSleep) return;
  c.save();
  const arcW = Math.min(w * 0.72, 680);
  const cx = w * 0.5;
  const rX = arcW * 0.5;
  const rY = Math.min(line * 0.34, 155);
  const cy = line - 6;

  // Ultra-subtle dashed horizon arc (24h span from 00:00 left -> 12:00 zenith -> 24:00 right)
  c.strokeStyle = 'rgba(220,235,255,0.12)';
  c.lineWidth = 0.8;
  c.setLineDash([3, 6]);
  c.beginPath();
  c.ellipse(cx, cy, rX, rY, 0, Math.PI, TAU);
  c.stroke();
  c.setLineDash([]);

  const hourPoint = (/** @type {number} */ hour) => {
    const a = Math.PI + (Math.max(0, Math.min(24, hour)) / 24) * Math.PI;
    return { x: cx + Math.cos(a) * rX, y: cy + Math.sin(a) * rY };
  };
  const parseHour = (/** @type {string} */ iso) => {
    const m = iso.match(/T(\d{2}):(\d{2})/);
    if (!m) return null;
    return Number(m[1]) + Number(m[2]) / 60;
  };
  if (hasSleep) {
    const h0 = parseHour(healthArc.sleepStart);
    const h1 = parseHour(healthArc.sleepEnd);
    if (h0 !== null && h1 !== null) {
      const a0 = Math.PI + (h0 / 24) * Math.PI;
      const a1 = Math.PI + (Math.max(h0 + 0.25, h1) / 24) * Math.PI;
      c.strokeStyle = 'rgba(130,190,255,0.42)';
      c.lineWidth = 2.4;
      c.beginPath();
      c.ellipse(cx, cy, rX, rY, 0, a0, a1);
      c.stroke();
    }
  }
  if (hasSteps) {
    const maxS = Math.max(1, ...healthArc.hourlySteps.map((s) => s.steps));
    for (const s of healthArc.hourlySteps) {
      const p = hourPoint(s.hour + 0.5);
      const ratio = s.steps / maxS;
      const rad = 1.4 + ratio * 3.8;
      halo(c, p.x, p.y, rad * 3.2, rad * 3.2, 'rgba(248,214,132,' + (0.14 + ratio * 0.34) + ')');
      disc(c, p.x, p.y, rad, 'rgba(255,238,196,' + (0.45 + ratio * 0.5) + ')');
    }
  }
  // Subtle walk markers when explicitly logged
  const walkMarks = /** @type {const} */ ([
    [healthArc.morningWalk, 7.5],
    [healthArc.postLunchWalk, 13.5],
    [healthArc.eveningWalk, 18.5]
  ]);
  for (const [val, hr] of walkMarks) {
    if (String(val).toUpperCase() !== 'YES') continue;
    const p = hourPoint(hr);
    const pulse = 0.78 + 0.22 * Math.sin(t * 2.1 + hr);
    halo(c, p.x, p.y, 11 * pulse, 11 * pulse, 'rgba(116,240,198,0.38)');
    disc(c, p.x, p.y, 2.2, '#e8fff7');
  }
  c.restore();
}

/** Perspective lake water with mirrored reflections, fish, ripples & drifting lantern boat.
 * @param {Brush} c @param {number} w @param {number} h @param {number} line @param {number} t
 * @param {LivingSignals} signals @param {number} dust @param {SkyState} sky @param {number} sunX @param {number} sunY @param {number} sunR
 * @param {number} moonX @param {number} moonY @param {number} moonR @param {number} planetX @param {number} planetY @param {number} planetR
 * @param {boolean} cinema @param {WaterRipple[]} ripples @param {CameraState} cam */
function waterWorld(
  c,
  w,
  h,
  line,
  t,
  signals,
  dust,
  sky,
  sunX,
  sunY,
  sunR,
  moonX,
  moonY,
  moonR,
  planetX,
  planetY,
  planetR,
  cinema,
  ripples,
  cam
) {
  const phase = sky.phase;
  const lakeH = Math.max(1, h - line);
  const warm = phase === 'dawn' || phase === 'dusk';
  const calm = Math.max(signals.sleep.intensity, signals.hydration.intensity);
  const warmth = Math.max(signals.movement.intensity, signals.nourishment.intensity);
  const sea = c.createLinearGradient(0, line, 0, h);
  if (phase === 'day') {
    sea.addColorStop(0, '#5a94c2');
    sea.addColorStop(0.28, '#2b5e8c');
    sea.addColorStop(1, '#091f38');
  } else if (warm) {
    sea.addColorStop(0, '#724d6c');
    sea.addColorStop(0.22, '#282c54');
    sea.addColorStop(1, '#050a1c');
  } else {
    sea.addColorStop(0, '#1e3058');
    sea.addColorStop(0.26, '#0f1b38');
    sea.addColorStop(1, '#030612');
  }
  c.fillStyle = sea;
  c.fillRect(0, line, w, lakeH);

  c.save();
  c.beginPath();
  c.rect(0, line, w, lakeH);
  c.clip();

  // Shoreline mist band
  const mist = c.createLinearGradient(0, line, 0, line + lakeH * 0.34);
  mist.addColorStop(
    0,
    warm
      ? 'rgba(255,184,132,0.18)'
      : phase === 'day'
        ? 'rgba(220,242,255,0.22)'
        : 'rgba(130,170,224,0.12)'
  );
  mist.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = mist;
  c.fillRect(0, line, w, lakeH * 0.34);

  // Rippled reflection columns for Sun, Moon, and Ringed Planet
  const reflectColumn = (
    /** @type {number} */ rx,
    /** @type {number} */ ry,
    /** @type {number} */ rr,
    /** @type {string} */ color,
    /** @type {number} */ strength
  ) => {
    if (strength <= 0.02 || ry > line + 8) return;
    c.save();
    c.globalCompositeOperation = 'lighter';
    const dist = Math.max(0.1, (line - ry) / Math.max(line, 1));
    const slices = 22;
    for (let i = 0; i < slices; i++) {
      const f = i / slices;
      const y = line + 4 + f * lakeH * (0.42 + dist * 0.35);
      const wave = Math.sin(t * 2.1 + i * 0.92) * (2.5 + f * 12);
      const rw = Math.max(4, rr * (1.2 + f * 3.8));
      c.globalAlpha = (1 - f * 0.86) * strength * (0.55 + 0.45 * Math.sin(t * 1.7 + i * 1.4));
      c.fillStyle = color;
      c.fillRect(rx + wave - rw * 0.5, y, rw, 1.0 + f * 1.8);
    }
    c.restore();
  };

  if (phase !== 'night') {
    reflectColumn(sunX, sunY, sunR, warm ? '#ffd49c' : '#e6f6ff', warm ? 0.48 : 0.36);
  }
  if (phase === 'night' || phase === 'dusk' || (sky.moon?.up && sky.moon.up > 0)) {
    reflectColumn(moonX, moonY, moonR, '#d8e8ff', phase === 'night' ? 0.38 : 0.16);
  }
  if (cinema) {
    reflectColumn(planetX, planetY, planetR * 0.9, '#f2d4a8', 0.22);
  }

  // Horizontal drifting water shimmer glints
  if (dust) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    const shimmerCount = Math.round(78 * dust);
    const accentHue = warmth >= calm && warmth > 0 ? 38 : warm ? 32 : 204;
    for (let i = 0; i < shimmerCount; i++) {
      const depth = Math.pow(scatter(i * 11.3), 1.7);
      const y = line + 4 + depth * (lakeH - 8);
      const drift = Math.sin(t * (0.42 + scatter(i * 2.9) * 0.6) + i * 3.1) * (12 + depth * 28);
      const x = (((scatter(i * 7.1) * w + drift) % w) + w) % w;
      const len = 3 + depth * (14 + scatter(i * 5.7) * 24);
      const thick = 0.5 + depth * 0.95;
      const flicker = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.45 + i * 4.7));
      c.globalAlpha = (0.08 + (warmth + calm) * 0.11) * flicker * (0.32 + depth * 0.68);
      c.fillStyle = 'hsl(' + (i % 3 === 0 ? 40 : accentHue) + ',88%,82%)';
      c.fillRect(x - len / 2, y, len, thick);
    }
    c.restore();
  }

  // Pointer / touch interactive water ripples
  for (let i = ripples.length - 1; i >= 0; i--) {
    const rp = ripples[i];
    const age = t - rp.born;
    if (age > 2.2 || age < 0) continue;
    const p = age / 2.2;
    const rr = 12 + p * 66;
    c.strokeStyle = 'rgba(220,242,255,' + (1 - p) * 0.34 + ')';
    c.lineWidth = 1.0 - p * 0.5;
    c.beginPath();
    c.ellipse(rp.x, Math.max(line + 4, rp.y), rr, rr * 0.24, 0, 0, TAU);
    c.stroke();
  }

  // Underwater fish silhouettes + gentle surface rise rings
  const sBase = Math.max(0.72, Math.min(1.22, Math.min(w / 1100, h / 720)));
  for (let f = 0; f < 4; f++) {
    const dir = f % 2 === 0 ? 1 : -1;
    const speed = 10 + f * 3.2;
    const travel = ((t * speed + f * 230) % (w + 180)) - 90;
    const fx = dir > 0 ? travel : w - travel;
    const fy = line + lakeH * (0.52 + f * 0.11) + Math.sin(t * 0.72 + f * 2.1) * 5;
    const wag = Math.sin(t * (3.2 + f * 0.6) + f) * 2.6;
    const fLen = (8.5 + f * 1.6) * sBase;
    c.save();
    c.translate(fx, fy);
    c.scale(dir, 1);
    c.globalAlpha = phase === 'day' ? 0.34 : 0.22;
    c.fillStyle = f % 2 === 1 ? '#ffd8a8' : '#8ed6ee';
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
    const rp = (t * 0.19 + f * 0.29) % 1;
    if (rp < 0.42) {
      const rr = (rp / 0.42) * 19 * sBase;
      c.globalAlpha = (1 - rp / 0.42) * 0.18;
      c.strokeStyle = '#d4ebff';
      c.lineWidth = 0.75;
      c.beginPath();
      c.ellipse(fx, fy - 2, rr, rr * 0.22, 0, 0, TAU);
      c.stroke();
    }
  }
  c.globalAlpha = 1;

  // Quiet wooden skiff drifting smoothly across the lake
  const bx = w * 0.56 + Math.sin(t * 0.045) * (w * 0.2) + cam.tiltX * 14;
  const by = line + lakeH * 0.42 + Math.sin(t * 0.85) * 1.8 + cam.tiltY * 3;
  const tilt = Math.sin(t * 0.62 + 0.4) * 0.024;
  const lanternX = bx - 30 * sBase;
  const lanternBoost = phase === 'day' ? 0.12 : warm ? 0.86 : 1.18;
  if (lanternBoost > 0.15) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let r = 0; r < 18; r++) {
      const f = r / 18;
      const ry = by + 5 * sBase + f * lakeH * 0.48;
      const wave = Math.sin(t * 1.9 + r * 0.95) * (2.5 + f * 7);
      const rw = (5 + f * 19 + Math.sin(t * 2.4 + r * 1.3) * 3) * sBase;
      c.globalAlpha = (1 - f) * (0.34 + 0.1 * Math.sin(t * 2.8 + r)) * lanternBoost;
      c.fillStyle = r % 3 === 0 ? '#fff0c4' : '#ffbf6e';
      c.fillRect(lanternX + wave - rw / 2, ry, rw, (1.2 + f * 1.4) * sBase);
    }
    c.restore();
  }
  for (let k = 0; k < 3; k++) {
    const wp = (t * 0.24 + k / 3) % 1;
    c.globalAlpha = (1 - wp) * 0.18;
    c.strokeStyle = '#d9e6ff';
    c.lineWidth = 0.8;
    c.beginPath();
    c.ellipse(
      bx + wp * 18 * sBase,
      by + 3 * sBase,
      (38 + wp * 46) * sBase,
      (3 + wp * 4) * sBase,
      0,
      0,
      TAU
    );
    c.stroke();
  }
  c.globalAlpha = 0.34;
  c.fillStyle = '#03060f';
  c.beginPath();
  c.ellipse(bx, by + 6 * sBase, 36 * sBase, 4.2 * sBase, 0, 0, TAU);
  c.fill();
  c.globalAlpha = 1;

  c.save();
  c.translate(bx, by);
  c.rotate(tilt);
  c.scale(sBase, sBase);
  c.strokeStyle = '#141926';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(8, -2);
  c.lineTo(38, 6.5);
  c.stroke();
  // Quiet seated silhouette
  c.fillStyle = '#0b101d';
  c.beginPath();
  c.moveTo(-2, -1);
  c.quadraticCurveTo(-4, -14, 1, -18);
  c.quadraticCurveTo(6, -18, 8, -14);
  c.quadraticCurveTo(11, -10, 10, -1);
  c.closePath();
  c.fill();
  c.beginPath();
  c.arc(4.2, -22.2, 4.2, 0, TAU);
  c.fill();
  c.beginPath();
  c.ellipse(3.6, -24.8, 9.5, 1.9, -0.1, 0, TAU);
  c.fill();
  c.beginPath();
  c.moveTo(-1, -25.2);
  c.quadraticCurveTo(3.6, -30.5, 8.2, -25.2);
  c.closePath();
  c.fill();
  // Slender hull
  c.fillStyle = '#080c18';
  c.beginPath();
  c.moveTo(-36, -6.5);
  c.quadraticCurveTo(-22, -2.5, 0, -2);
  c.quadraticCurveTo(22, -2.5, 34, -5);
  c.quadraticCurveTo(26, 4.5, 8, 5.2);
  c.quadraticCurveTo(-18, 5.4, -36, -6.5);
  c.closePath();
  c.fill();
  c.strokeStyle = warm ? 'rgba(255,205,138,0.34)' : 'rgba(170,206,255,0.24)';
  c.lineWidth = 0.95;
  c.beginPath();
  c.moveTo(-36, -6.5);
  c.quadraticCurveTo(-22, -2.5, 0, -2);
  c.quadraticCurveTo(22, -2.5, 34, -5);
  c.stroke();
  // Lantern post & glowing bow lantern
  c.strokeStyle = '#151b2b';
  c.lineWidth = 1.1;
  c.beginPath();
  c.moveTo(-30, -4.5);
  c.quadraticCurveTo(-30.5, -13.5, -28.5, -13.5);
  c.lineTo(-30, -9.5);
  c.stroke();
  if (lanternBoost > 0.15) {
    const lp = 0.85 + 0.15 * Math.sin(t * 3.1);
    halo(
      c,
      -30,
      -9.5,
      24 * lp,
      20 * lp,
      'rgba(255,190,104,' + 0.42 * Math.min(1, lanternBoost) + ')'
    );
    halo(
      c,
      -30,
      -9.5,
      8 * lp,
      8 * lp,
      'rgba(255,232,168,' + 0.85 * Math.min(1, lanternBoost) + ')'
    );
    disc(c, -30, -9.5, 2.2, '#fff9e6');
  }
  c.restore();
  c.restore();
}

/** Delicate luminous arcs connecting hovered/observed domain orbs & pointer constellations.
 * @param {Brush} c @param {number} w @param {number} h @param {number} t
 * @param {LivingSignals} signals @param {HTMLElement[]} orbs @param {number} dust @param {CameraState} cam */
function currents(c, w, h, t, signals, orbs, dust, cam) {
  if (!dust) return;
  const active = orbs.findIndex((el) => el.matches(':hover,:focus-visible,.is-open'));
  const choices = signals.domains.flatMap((dom, i) => (dom.observed ? [i] : []));
  const nexusX = w * 0.5;
  const nexusY = h * 0.83;

  c.save();
  c.globalCompositeOperation = 'lighter';

  // Soft constellation tether lines linking observed orbs down to the Present nexus
  for (let i = 0; i < orbs.length; i++) {
    const dom = signals.domains[i];
    if (!dom || (!dom.observed && i !== active)) continue;
    const box = orbs[i].getBoundingClientRect();
    if (box.width === 0 || box.bottom < 0 || box.top > h) continue;
    const ox = box.left + box.width * 0.5;
    const oy = box.top + box.height * 0.5;
    const color = 'hsl(' + dom.hue + ',92%,76%)';
    const strength = i === active ? 0.65 : 0.22;
    const cx = (ox + nexusX) * 0.5 + Math.sin(t * 0.5 + i) * 32;
    const cy = Math.max(oy, nexusY) - Math.abs(ox - nexusX) * 0.14;
    c.strokeStyle = color;
    c.globalAlpha = strength;
    c.lineWidth = i === active ? 1.25 : 0.75;
    c.beginPath();
    c.moveTo(ox, oy);
    c.quadraticCurveTo(cx, cy, nexusX, nexusY);
    c.stroke();

    // Flowing evidence bead along active/rotating filament
    const isFeatured =
      i === active || (choices.length && i === choices[Math.floor(t * 0.35) % choices.length]);
    if (isFeatured) {
      const u = (t * 0.45 + i * 0.17) % 1;
      const bx = (1 - u) * (1 - u) * ox + 2 * (1 - u) * u * cx + u * u * nexusX;
      const by = (1 - u) * (1 - u) * oy + 2 * (1 - u) * u * cy + u * u * nexusY;
      c.globalAlpha = strength * 1.4;
      halo(c, bx, by, 14, 14, color);
      disc(c, bx, by, 2.0, '#fffdf4');
    }
  }

  // Pointer-reactive celestial particle halo & tether
  if (cam.pointerActive) {
    const px = (cam.pointerX * 0.5 + 0.5) * w;
    const py = (0.5 - cam.pointerY * 0.5) * h;
    halo(c, px, py, 95, 95, 'rgba(170,218,255,0.09)');
    for (let i = 0; i < orbs.length; i++) {
      const box = orbs[i].getBoundingClientRect();
      const ox = box.left + box.width * 0.5;
      const oy = box.top + box.height * 0.5;
      const d = Math.hypot(ox - px, oy - py);
      if (d < 210) {
        c.strokeStyle = 'rgba(255,232,178,' + (1 - d / 210) * 0.28 + ')';
        c.lineWidth = 0.7;
        c.beginPath();
        c.moveTo(px, py);
        c.lineTo(ox, oy);
        c.stroke();
      }
    }
  }
  c.restore();
}

/** Confirmed backend write launches a comet arc into the central Present water nexus.
 * @param {Brush} c @param {number} t @param {EvidenceFlight[]} flights */
function drawFlights(c, t, flights) {
  if (!flights.length) return;
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let i = flights.length - 1; i >= 0; i--) {
    const fl = flights[i];
    const age = t - fl.born;
    const dur = 1.35;
    if (age < 0 || age > dur) continue;
    const u = age / dur;
    const eased = 1 - Math.pow(1 - u, 3);
    const mx = (fl.sx + fl.tx) * 0.5;
    const my = Math.min(fl.sy, fl.ty) - 95;
    const col = 'hsl(' + fl.hue + ',96%,78%)';
    // Glowing trail
    for (let k = 0; k < 18; k++) {
      const v = Math.max(0, eased - k * 0.024);
      const px = (1 - v) * (1 - v) * fl.sx + 2 * (1 - v) * v * mx + v * v * fl.tx;
      const py = (1 - v) * (1 - v) * fl.sy + 2 * (1 - v) * v * my + v * v * fl.ty;
      const fade = (1 - k / 18) * (1 - Math.max(0, (u - 0.85) / 0.15));
      c.globalAlpha = fade * 0.85;
      halo(c, px, py, (1 - k / 22) * 14, (1 - k / 22) * 14, col);
      disc(c, px, py, (1 - k / 22) * 2.8, '#fffdf4');
    }
    // Arrival water burst
    if (u > 0.72) {
      const b = (u - 0.72) / 0.28;
      c.globalAlpha = (1 - b) * 0.75;
      c.strokeStyle = col;
      c.lineWidth = 1.5;
      c.beginPath();
      c.ellipse(fl.tx, fl.ty, 12 + b * 88, 4 + b * 22, 0, 0, TAU);
      c.stroke();
    }
  }
  c.restore();
}

/** Main frame renderer for YUTORI's 4-Phase Living Sanctuary.
 * @param {Brush} c @param {number} w @param {number} h @param {number} time
 * @param {SkyState} sky @param {LivingSignals} signals @param {HTMLElement[]} orbs
 * @param {number} dust @param {number} depth @param {number} pulse
 * @param {CameraState} cam @param {WaterRipple[]} ripples @param {EvidenceFlight[]} flights @param {HealthArc|null} healthArc */
export function landscape(
  c,
  w,
  h,
  time,
  sky,
  signals,
  orbs,
  dust,
  depth,
  pulse,
  cam,
  ripples,
  flights,
  healthArc
) {
  const prefs = document.documentElement.dataset;
  const cinema = prefs.sky === 'cinematic';
  const phase = sky.phase || 'night';
  const daylight = sky.daylight;
  const warm = phase === 'dawn' || phase === 'dusk';
  const light = cinema ? Math.max(0.22, daylight * 0.75) : daylight;

  const line = h * (0.76 - depth * 0.055) + cam.tiltY * 4;
  const sunX =
    sky.sun && !sky.illustrative
      ? w * Math.max(0.08, Math.min(0.92, sky.sun.x))
      : w * (w < 760 ? 0.14 : 0.18 + daylight * 0.22);
  const sunY =
    phase === 'night'
      ? line + 40
      : line - Math.min(w * 0.72, h) * (0.06 + light * 0.28) + cam.tiltY * 6;
  const sunR = Math.min(w * 0.032, h * 0.028);

  const moonX =
    sky.moon && !sky.illustrative ? w * Math.max(0.76, Math.min(0.88, sky.moon.x)) : w * 0.85;
  const moonY = h * 0.265 + cam.tiltY * 5;
  const moonR = Math.min(w * 0.025, h * 0.029, 25);
  const planetX = w * 0.14 + cam.tiltX * 6;
  const planetY = h * 0.255 + cam.tiltY * 4;
  const planetR = Math.min(w * 0.038, h * 0.045, 38);

  const wind = prefs.organic === 'false' ? 0 : time;
  const water = prefs.water === 'false' ? 0 : time;

  c.clearRect(0, 0, w, h);
  c.save();

  // Gentle pinch-to-zoom camera transform around the horizon center
  if (Math.abs(cam.zoom - 1) > 0.002) {
    c.translate(w * 0.5, h * 0.56);
    c.scale(cam.zoom, cam.zoom);
    c.translate(-w * 0.5, -h * 0.56);
  }

  // Rayleigh/Mie time-of-day atmospheric sky wash
  const skyGrad = c.createLinearGradient(0, 0, 0, line);
  if (phase === 'day') {
    skyGrad.addColorStop(0, cinema ? 'rgba(20,58,118,0.86)' : 'rgba(24,74,142,0.92)');
    skyGrad.addColorStop(0.55, 'rgba(84,152,212,0.84)');
    skyGrad.addColorStop(1, 'rgba(196,226,246,0.9)');
  } else if (phase === 'dawn') {
    skyGrad.addColorStop(0, 'rgba(24,34,78,0.78)');
    skyGrad.addColorStop(0.56, 'rgba(156,96,138,0.72)');
    skyGrad.addColorStop(1, 'rgba(255,190,136,0.82)');
  } else if (phase === 'dusk') {
    skyGrad.addColorStop(0, 'rgba(16,24,64,0.82)');
    skyGrad.addColorStop(0.54, 'rgba(128,68,122,0.72)');
    skyGrad.addColorStop(1, 'rgba(255,146,104,0.76)');
  } else {
    skyGrad.addColorStop(0, 'rgba(4,7,20,0.45)');
    skyGrad.addColorStop(1, 'rgba(16,28,58,0.36)');
  }
  c.fillStyle = skyGrad;
  c.fillRect(-w * 0.25, -h * 0.25, w * 1.5, line + h * 0.25);

  if (cinema || phase === 'night') {
    aurora(c, w, h, wind, (cinema ? 0.34 : 0.16) + signals.hydration.intensity * 0.22);
  }

  const nightAlpha = phase === 'night' ? 1 : phase === 'dusk' ? 0.58 : phase === 'dawn' ? 0.35 : 0;
  nightSky(c, w, h, line, time, nightAlpha, cam);

  // Drifting star dust & twinkling high-altitude stars
  if (dust && nightAlpha > 0.08) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    const starCount = Math.round(130 * dust);
    for (let i = 0; i < starCount; i++) {
      const x = scatter(i * 7) * w + cam.tiltX * (2 + scatter(i * 4.3) * 8);
      const y = scatter(i * 7 + 1) * line * 0.94 + cam.tiltY * 3;
      const size = scatter(i + 12) ** 4;
      c.globalAlpha = (0.42 + 0.36 * Math.sin(time * 1.35 + i * 7)) * nightAlpha;
      const color = i % 3 ? '#bfe8ff' : '#ffdd96';
      if (size > 0.68) {
        halo(c, x, y, 8 * size, 8 * size, color + '5c');
        halo(c, x, y, 1, 6.5 * size, color);
        halo(c, x, y, 5.5 * size, 0.8, color);
      }
      disc(c, x, y, 0.5 + size, color);
    }
    c.restore();
  }

  clouds(c, w, h, line, wind, phase);

  // Signature First Light ringed gas giant
  if (cinema) {
    drawRingedPlanet(c, planetX, planetY, planetR, phase === 'day' ? 0.42 : 0.86);
  }

  // Accurate Moon crescent (+ faint daytime Moon when geometrically visible)
  const moonAlpha =
    phase === 'night'
      ? 0.96
      : phase === 'dusk'
        ? 0.78
        : phase === 'dawn'
          ? 0.52
          : sky.moon && sky.moon.up > 0
            ? 0.28
            : 0;
  drawMoon(c, moonX, moonY, moonR, sky.illumination ?? 0.5, moonAlpha);

  // Sun halo & disc
  if (phase !== 'night') {
    const tint = phase === 'dawn' ? '#ffb284' : phase === 'dusk' ? '#ff8b5a' : '#fff0c8';
    halo(c, sunX, line, w * 0.58, h * 0.28, warm ? tint + '84' : 'rgba(200,235,255,0.45)');
    halo(c, sunX, sunY, w * 0.3, h * 0.22, tint + '70');
    c.save();
    c.globalCompositeOperation = 'lighter';
    halo(c, sunX, sunY, 5.5 * sunR, 5.5 * sunR, tint + '80');
    halo(c, sunX, sunY, 2.8 * sunR, 2.8 * sunR, '#fff4cc94');
    disc(c, sunX, sunY, sunR, warm ? '#fffde0' : '#ffffff');
    halo(c, sunX, sunY, 11 * sunR, 1.4, '#fff5cfcf');
    c.restore();
  }

  drawRealDayArc(c, w, line, healthArc, time);

  ridges(c, w, h, line, sunX, light, phase, cam);
  valleyMist(
    c,
    w,
    h,
    line,
    wind,
    phase === 'dawn' ? 0.95 : phase === 'dusk' ? 0.45 : phase === 'day' ? 0.16 : 0.28
  );

  waterWorld(
    c,
    w,
    h,
    line,
    water,
    signals,
    dust,
    sky,
    sunX,
    sunY,
    sunR,
    moonX,
    moonY,
    moonR,
    planetX,
    planetY,
    planetR,
    cinema,
    ripples,
    cam
  );

  wildlife(c, w, h, line, wind, phase, dust);
  foregroundReeds(c, w, h, wind, cam, phase);

  // Confirmed write central oasis ripple
  if (pulse) {
    halo(c, w * 0.5, h * 0.83, w * 0.42, h * 0.26, 'rgba(255,214,132,' + pulse * 0.28 + ')');
  }
  c.restore();

  // Screen-space filaments, pointer constellations & evidence flight connect cleanly to DOM orbs
  currents(c, w, h, time, signals, orbs, dust, cam);
  drawFlights(c, time, flights);
}
