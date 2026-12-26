import { flight } from '../shared/flight/index.mjs';
import { landscape } from './landscape.mjs';
import { random, glow } from './celestial.mjs';
/** @typedef {CanvasRenderingContext2D} Brush */
/** @typedef {ReturnType<typeof import('../entities/day/index.mjs').groveState>} Grove */
const tau = Math.PI * 2;
/** Coordinates correspond to the intrinsic 16:9 art, before responsive cropping.
 * @param {Brush} c @param {number} t */
function currents(c, t) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  const hue = '#5cceff';
  // Short crest segments travel out from the far bank and broaden in perspective.
  for (let i = 0; i < 850; i++) {
    const u = random(i + 1),
      phase = random(i + 174) * tau;
    const z = (random(i + 1221) + t * (0.027 + random(i + 573) * 0.027)) % 1;
    const x = 96 + u * 607 + Math.cos(t * 0.8 + phase) * 8 * z - 30 * z * z;
    const y = 324 + z * z * 99 + 1.1 * z * Math.sin(phase + t);
    c.globalAlpha =
      Math.sin(z * Math.PI) *
      (0.08 + 0.46 * random(i + 81)) *
      Math.pow(0.5 + 0.5 * Math.sin(phase + t * 1.65), 2);
    c.fillStyle = u > 0.55 ? hue : '#df7bfa';
    c.fillRect(x, y, (1 + random(i + 213) * 16) * z, 0.4 + z * 0.8);
  }
  c.restore();
}
/** A falling stream accelerates under gravity. Separate jets curve over the
 * cliff, break into spray and widen into reflected ripples below the falls.
 * @param {Brush} c @param {number} t @param {number} w @param {number} h @param {boolean} portrait @param {import('./landscape.mjs').Clock} clock */
function lake(c, t, w, h, portrait, clock) {
  const shore = h * (portrait ? 0.763 : 0.754),
    foot = w * (portrait ? 0.912 : 0.923);
  const top = h * (portrait ? 0.565 : 0.375),
    lip = w * (portrait ? 0.969 : 0.961);
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < (portrait ? 250 : 490); i++) {
    const u = (random(i + 12) + t * (0.49 + 0.24 * random(i + 389))) % 1;
    const z = u * u;
    const drift = (random(i + 712) - 0.5) * w * (portrait ? 0.031 : 0.015);
    const x = foot + (lip - foot) * Math.exp(-4 * u) + drift * (0.6 + 1.22 * u);
    const y = top + (shore - top) * z;
    c.globalAlpha = Math.sin(u * Math.PI) * (0.07 + 0.44 * random(i + 99));
    c.strokeStyle = i % 3 ? '#77c8fd' : '#b5f5ff';
    c.lineWidth = 0.3 + random(i + 63) * 1.5;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x - 1 - (lip - foot) * 0.13 * Math.exp(-4 * u), y + u * (shore - top) * 0.066);
    c.stroke();
  }
  for (let i = 0; i < 65; i++) {
    const u = (random(i + 886) + t * 0.39) % 1;
    c.globalAlpha = (portrait ? 0.068 : 0.16) * Math.sin(u * Math.PI);
    glow(
      c,
      foot + Math.cos(i) * u * w * 0.076,
      shore - (0.025 * u + Math.sin(u * Math.PI) * random(i) * 0.023) * h,
      Math.min(h, w * 0.83) * (0.006 + 0.038 * u),
      '#acdbff'
    );
  }
  c.restore();
  surfaceLight(c, t, w, h, shore, foot, clock);
}
// Cache the ink and blossoms in the same coordinate space as the drifting petals.
// Only the light in the branches changes as the day's reflections are recorded.
const tips = [
  [430, 138],
  [626, 101],
  [507, 76],
  [361, 178],
  [684, 158],
  [467, 105],
  [572, 61],
  [396, 120]
];
let orchard = /** @type {HTMLCanvasElement|undefined} */ (undefined);
/** Draw an organic tapered curved limb segment for the ancient cherry tree.
 * @param {Brush} c @param {number} x0 @param {number} y0 @param {number} cx @param {number} cy
 * @param {number} x1 @param {number} y1 @param {number} w0 @param {number} w1 @param {string|CanvasGradient} fill */
function limb(c, x0, y0, cx, cy, x1, y1, w0, w1, fill) {
  const steps = 12;
  /** @type {Array<[number,number]>} */
  const left = [];
  /** @type {Array<[number,number]>} */
  const right = [];
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const inv = 1 - f;
    const x = inv * inv * x0 + 2 * inv * f * cx + f * f * x1;
    const y = inv * inv * y0 + 2 * inv * f * cy + f * f * y1;
    const tx = 2 * inv * (cx - x0) + 2 * f * (x1 - cx);
    const ty = 2 * inv * (cy - y0) + 2 * f * (y1 - cy);
    const len = Math.max(0.001, Math.hypot(tx, ty));
    const nx = -ty / len;
    const ny = tx / len;
    const half = (w0 + (w1 - w0) * Math.pow(f, 0.85)) * 0.5;
    left.push([x + nx * half, y + ny * half]);
    right.push([x - nx * half, y - ny * half]);
  }
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(left[0][0], left[0][1]);
  for (let i = 1; i <= steps; i++) c.lineTo(left[i][0], left[i][1]);
  for (let i = steps; i >= 0; i--) c.lineTo(right[i][0], right[i][1]);
  c.closePath();
  c.fill();
}

/** Draw a natural layered sakura blossom cluster with subtle moonlight shading.
 * @param {Brush} c @param {number} bx @param {number} by @param {number} spread @param {number} seed */
function blossomCluster(c, bx, by, spread, seed) {
  const moonDist = Math.hypot(bx - 670, by - 225);
  const lit = Math.max(0, Math.min(1, 1 - (moonDist - 90) / 360));
  const darkPalette = ['#3e1c34c8', '#522241c4', '#6b2c50bc'];
  const midPalette = ['#8c3c62bd', '#b05478ba', '#ca6d8fb4'];
  const lightPalette = ['#e69ab2a8', '#f5c2cca4', '#ffe0dca0'];
  const count = 34;
  for (let k = 0; k < count; k++) {
    const s = seed * 131 + k * 37;
    const angle = random(s) * tau;
    const dist = spread * Math.pow(random(s + 13), 0.62);
    const px = bx + Math.cos(angle) * dist;
    const py = by + Math.sin(angle) * dist * 0.62;
    const upper = py < by + spread * 0.08;
    const right = px > bx - spread * 0.1;
    const useLit = upper && right && random(s + 29) < 0.35 + lit * 0.55;
    const useMid = !useLit && (upper || random(s + 41) < 0.48 + lit * 0.25);
    const pal = useLit ? lightPalette : useMid ? midPalette : darkPalette;
    c.fillStyle = pal[k % pal.length];
    const sz = 1.6 + random(s + 53) * 3.1;
    c.beginPath();
    c.ellipse(px, py, sz, sz * (0.52 + random(s + 67) * 0.36), random(s + 79) * tau, 0, tau);
    c.fill();
  }
}

/** Paint a subtle silhouetted wooden sailboat with billowing sail & wavy reflection.
 * @param {Brush} c @param {number} x @param {number} y @param {number} scale @param {number} dir
 * @param {number} t @param {number} shoreY @param {number} waterBottom @param {string} rimColor @param {number} darkness */
function drawJournalBoat(c, x, y, scale, dir, t, shoreY, waterBottom, rimColor, darkness) {
  const bob = Math.sin(t * 1.15) * 1.2 * scale;
  const rock = Math.sin(t * 0.85 + 0.7) * 0.028;

  /** @param {boolean} mirror */
  function silhouette(mirror) {
    c.save();
    c.translate(x, y + bob);
    c.rotate(mirror ? -rock : rock);
    c.scale(dir * scale, mirror ? -scale * 0.78 : scale);

    // Hull with curved sheer line & transom stern.
    c.fillStyle = mirror ? 'rgba(6,10,20,0.42)' : 'rgba(8,10,18,' + darkness + ')';
    c.beginPath();
    c.moveTo(-26, -3);
    c.quadraticCurveTo(-8, -1, 18, -5);
    c.lineTo(25, -8);
    c.quadraticCurveTo(22, 1, 15, 4);
    c.lineTo(-19, 4);
    c.quadraticCurveTo(-24, 2, -26, -3);
    c.closePath();
    c.fill();

    // Slender mast & tilted boom.
    c.strokeStyle = mirror ? 'rgba(6,10,20,0.34)' : 'rgba(10,12,20,' + darkness + ')';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(4, -3);
    c.lineTo(3, -38);
    c.moveTo(4, -10);
    c.lineTo(-15, -13);
    c.stroke();

    // Billowing gaff/triangular sail inspired by quiet dusk sailboats.
    c.fillStyle = mirror ? 'rgba(12,16,28,0.28)' : 'rgba(20,20,32,' + darkness * 0.9 + ')';
    c.beginPath();
    c.moveTo(3, -36);
    c.quadraticCurveTo(-11, -24, -15, -13);
    c.quadraticCurveTo(-4, -10, 3, -10);
    c.closePath();
    c.fill();

    if (!mirror) {
      // Soft moonlight rim kissing the billowing leading edge & hull gunwale.
      c.strokeStyle = rimColor;
      c.lineWidth = 0.7;
      c.beginPath();
      c.moveTo(3, -36);
      c.quadraticCurveTo(-11, -24, -15, -13);
      c.moveTo(-25, -3);
      c.quadraticCurveTo(-6, -1, 24, -7.5);
      c.stroke();
    }

    // Quiet seated sailor silhouette at the helm.
    c.fillStyle = mirror ? 'rgba(6,10,20,0.32)' : 'rgba(7,9,16,' + darkness + ')';
    c.beginPath();
    c.ellipse(-15, -7, 2.6, 3.8, -0.1, 0, tau);
    c.fill();
    c.beginPath();
    c.arc(-15, -12, 2.05, 0, tau);
    c.fill();
    c.restore();
  }

  // Soft rippling V-wake trailing behind the stern.
  c.save();
  c.beginPath();
  c.rect(0, shoreY, 800, waterBottom - shoreY);
  c.clip();
  for (let i = 0; i < 6; i++) {
    const f = i / 6;
    const wx = x - dir * (18 + f * 58) * scale;
    const spread = (3 + f * 12) * scale;
    c.strokeStyle = 'rgba(220,206,228,' + (1 - f) * 0.14 + ')';
    c.lineWidth = 0.75;
    c.beginPath();
    c.moveTo(wx, y + 3 * scale + Math.sin(t * 2 + i) * 0.7);
    c.lineTo(wx - dir * 10 * scale, y + 3 * scale + spread * 0.35);
    c.moveTo(wx, y + 3 * scale);
    c.lineTo(wx - dir * 10 * scale, y + 3 * scale - spread * 0.16);
    c.stroke();
  }
  // Shivering water reflection slices.
  silhouette(true);
  c.restore();
  silhouette(false);
}

function blossomTree() {
  const art = document.createElement('canvas');
  art.width = 1600;
  art.height = 900;
  const c = art.getContext('2d');
  if (!c) return art;
  c.scale(2, 2);

  // Atmospheric twilight-to-indigo sky with smooth horizon haze.
  const sky = c.createLinearGradient(0, 0, 0, 450);
  for (const [at, color] of /** @type {const} */ ([
    [0, '#040816'],
    [0.36, '#151935'],
    [0.62, '#5e3d5d'],
    [0.715, '#9d6272'],
    [0.725, '#2b223d'],
    [0.84, '#0c1226'],
    [1, '#040917']
  ]))
    sky.addColorStop(at, color);
  c.fillStyle = sky;
  c.fillRect(0, 0, 800, 450);

  // Faint distant night stars in the upper sky.
  for (let i = 0; i < 85; i++) {
    const sx = random(i * 19 + 7) * 800;
    const sy = random(i * 31 + 11) * 205;
    const a = 0.14 + random(i * 43) * 0.52;
    c.fillStyle = 'rgba(232,236,255,' + a + ')';
    c.beginPath();
    c.arc(sx, sy, 0.35 + random(i * 59) * 0.75, 0, tau);
    c.fill();
  }

  // Soft glowing moon with subtle lunar shading & warm atmospheric corona.
  glow(c, 670, 225, 155, '#ffb88258');
  glow(c, 670, 225, 58, '#ffd9b27a');
  const moonGrad = c.createRadialGradient(664, 218, 2, 670, 225, 21);
  moonGrad.addColorStop(0, '#fff5e4');
  moonGrad.addColorStop(0.75, '#eed2b8');
  moonGrad.addColorStop(1, '#c89f90');
  c.fillStyle = moonGrad;
  c.beginPath();
  c.arc(670, 225, 20, 0, tau);
  c.fill();
  // Subtle lunar mare texture inside the moon disc.
  c.save();
  c.beginPath();
  c.arc(670, 225, 20, 0, tau);
  c.clip();
  for (let i = 0; i < 14; i++) {
    c.fillStyle = 'rgba(130,98,96,' + (0.06 + random(i + 201) * 0.08) + ')';
    c.beginPath();
    c.arc(656 + random(i + 12) * 28, 212 + random(i + 34) * 26, 2 + random(i + 56) * 5, 0, tau);
    c.fill();
  }
  c.restore();

  // Soft layered mountain ridges with aerial perspective mist.
  for (let k = 0; k < 3; k++) {
    const mg = c.createLinearGradient(0, 255 + k * 14, 0, 326);
    mg.addColorStop(0, ['#4d385a8c', '#261e3cc4', '#101428f2'][k]);
    mg.addColorStop(1, ['#261e3a88', '#15152cc8', '#090c1a'][k]);
    c.fillStyle = mg;
    c.beginPath();
    c.moveTo(0, 326);
    for (let x = 0; x <= 800; x += 4) {
      c.lineTo(
        x,
        274 +
          k * 14 +
          12 * Math.sin(x * 0.019 + k * 5.2) +
          5 * Math.sin(x * 0.041 + k * 3.1) +
          1.4 * random(x + k * 91)
      );
    }
    c.lineTo(800, 326);
    c.closePath();
    c.fill();
  }

  // Contoured mossy islet with organic shoreline (not a flat oval sticker).
  const bankGrad = c.createLinearGradient(0, 304, 0, 330);
  bankGrad.addColorStop(0, '#171124');
  bankGrad.addColorStop(0.55, '#0c0f1f');
  bankGrad.addColorStop(1, '#070a15');
  c.fillStyle = bankGrad;
  c.beginPath();
  c.moveTo(372, 324);
  c.bezierCurveTo(426, 311, 476, 304, 536, 303);
  c.bezierCurveTo(588, 303, 636, 311, 694, 324);
  c.quadraticCurveTo(540, 331, 372, 324);
  c.closePath();
  c.fill();
  // Soft silhouette reeds & grasses along the shoreline.
  c.strokeStyle = '#0e0c1a';
  for (let i = 0; i < 42; i++) {
    const gx = 398 + random(i * 17 + 3) * 268;
    const gy = 319 - Math.sin(((gx - 398) / 268) * Math.PI) * 11;
    const gh = 4 + random(i * 23) * 9;
    c.lineWidth = 0.65 + random(i * 31) * 0.55;
    c.beginPath();
    c.moveTo(gx, gy + 2);
    c.quadraticCurveTo(
      gx + (random(i) - 0.5) * 6,
      gy - gh * 0.6,
      gx + (random(i + 5) - 0.5) * 10,
      gy - gh
    );
    c.stroke();
  }

  // Subtle soft reflection of the moon & sakura hue in the water beneath.
  glow(c, 670, 344, 64, '#ffb98234');
  glow(c, 530, 345, 118, '#b85c7e1f');

  // Ancient gnarled sakura trunk with flared root buttresses & textured bark.
  const barkGrad = c.createLinearGradient(492, 185, 578, 316);
  barkGrad.addColorStop(0, '#2a1829');
  barkGrad.addColorStop(0.55, '#120d1b');
  barkGrad.addColorStop(0.88, '#231424');
  barkGrad.addColorStop(1, '#4b2a37');
  limb(c, 540, 316, 560, 266, 514, 214, 54, 28, barkGrad);
  limb(c, 516, 224, 502, 198, 526, 174, 30, 17, barkGrad);

  // Organic buttress roots gripping the contoured bank.
  const roots = [
    [526, 308, 496, 311, 456, 321, 14, 2.5],
    [532, 310, 508, 316, 482, 324, 10, 2],
    [548, 310, 576, 312, 616, 322, 14, 2.5],
    [544, 311, 566, 317, 594, 325, 9, 2],
    [538, 312, 536, 318, 524, 325, 8, 1.8]
  ];
  for (const [x0, y0, cx, cy, x1, y1, w0, w1] of roots)
    limb(c, x0, y0, cx, cy, x1, y1, w0, w1, '#140e1d');

  // Subtle bark fissures catching warm rim light on the moon-facing side.
  c.strokeStyle = 'rgba(182,120,126,0.34)';
  for (let i = 0; i < 16; i++) {
    const off = (random(i + 81) - 0.35) * 26;
    c.lineWidth = 0.6 + random(i + 12) * 0.9;
    c.beginPath();
    c.moveTo(542 + off * 0.9, 311 - random(i + 9) * 14);
    c.quadraticCurveTo(
      556 + off * 0.65,
      268 + (random(i) - 0.5) * 12,
      519 + off * 0.55,
      222 + random(i + 23) * 14
    );
    c.stroke();
  }

  // Recursive multi-tier branching structure ending cleanly at the 8 glowing tips.
  c.lineCap = 'round';
  for (let i = 0; i < tips.length; i++) {
    const [tx, ty] = tips[i];
    const originX = 518 + (tx - 528) * 0.08;
    const originY = 204 + (i % 2) * 12;
    const mx = originX + (tx - originX) * 0.48 + (random(i * 19 + 5) - 0.5) * 28;
    const my = originY + (ty - originY) * 0.6 + 18;
    // Primary curved bough.
    limb(c, originX, originY, mx, my, tx, ty, 17 - (i % 3) * 2.5, 4.5, '#191020');
    // Subtle moonlit bark rim along the right-facing branch contour.
    c.strokeStyle = 'rgba(196,132,136,0.28)';
    c.lineWidth = 0.9;
    c.beginPath();
    c.moveTo(originX + 4, originY);
    c.quadraticCurveTo(mx + 4, my - 2, tx + 1, ty);
    c.stroke();

    // Secondary twisting limbs & weeping cherry twigs.
    for (let j = 0; j < 7; j++) {
      const n = i * 31 + j;
      const sx = tx + (random(n * 17) - 0.5) * 86;
      const sy = ty + (random(n * 29) - 0.48) * 58;
      const cx = (tx + sx) * 0.5 + (random(n * 11) - 0.5) * 22;
      const cy = Math.min(ty, sy) - 10 + random(n * 13) * 18;
      limb(c, tx, ty + 4, cx, cy, sx, sy, 3.8, 1.0, '#1f1325');
      // Fine tertiary twigs.
      for (let m = 0; m < 2; m++) {
        const fx = sx + (random(n * 43 + m * 7) - 0.5) * 34;
        const fy = sy + (random(n * 53 + m * 11) - 0.35) * 28;
        c.strokeStyle = '#241528';
        c.lineWidth = 0.85;
        c.beginPath();
        c.moveTo(sx, sy);
        c.quadraticCurveTo((sx + fx) * 0.5, Math.min(sy, fy) - 6, fx, fy);
        c.stroke();
      }
    }
  }

  // Paint blossom canopy AFTER branches so foliage naturally weaves over limbs.
  // First pass: deep shadow underside tufts.
  for (let i = 0; i < tips.length; i++) {
    const [tx, ty] = tips[i];
    for (let j = 0; j < 7; j++) {
      const n = i * 47 + j;
      const bx = tx + (random(n * 19) - 0.5) * 92;
      const by = ty + 14 + (random(n * 31) - 0.45) * 46;
      blossomCluster(c, bx, by, 26 + random(n) * 16, n + 100);
    }
  }
  // Second pass: airy mid & moonlit crown clusters.
  for (let i = 0; i < tips.length; i++) {
    const [tx, ty] = tips[i];
    for (let j = 0; j < 10; j++) {
      const n = i * 59 + j;
      const bx = tx + (random(n * 23) - 0.5) * 98;
      const by = ty - 6 + (random(n * 37) - 0.52) * 52;
      blossomCluster(c, bx, by, 18 + random(n + 7) * 15, n + 500);
    }
  }
  return art;
}
/** @param {Brush} c @param {number} t @param {Grove} state */
function tree(c, t, state) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < Math.min(tips.length, state.branches); i++) {
    const [x, y] = tips[i];
    glow(c, x, y, 47, '#ffad5c91');
    glow(c, x, y, 8, '#fff2bf');
    c.strokeStyle = '#ffbd75b5';
    c.lineWidth = 1.6;
    c.setLineDash([2, 4]);
    c.lineDashOffset = -t * 8;
    c.beginPath();
    c.moveTo(543, 321);
    c.bezierCurveTo(586, 254, 485, 260, 523, 213);
    c.bezierCurveTo(534, 163, x - (x - 528) * 0.2, y + 70, x, y);
    c.stroke();
  }
  for (let i = 0; i < 82; i++) {
    const x = 345 + random(i) * 360,
      y = 139 + Math.sin(i) * 65 + Math.sin(t * 0.4 + i) * 6;
    c.globalAlpha = 0.35 + 0.26 * Math.sin(t * 1.4 + i);
    glow(c, x, y, 2 + random(i + 631) * 4, '#ffdf99');
  }
  c.restore();
}
/** @param {HTMLDivElement} layer */
export function habitat(layer) {
  const landscapeFrame = landscape();
  let touchX = 0,
    touchY = 0,
    touchTime = -9;
  if (layer.classList.contains('horizon-art'))
    window.addEventListener('pointerdown', (e) => {
      if (
        !(e.target instanceof HTMLCanvasElement) ||
        document.documentElement.dataset.route !== 'today' ||
        scrollY > 30
      )
        return;
      if (
        e.clientY < innerHeight * 0.77 ||
        e.clientX < innerWidth * 0.24 ||
        e.clientX > innerWidth * 0.77
      )
        return;
      touchX = e.clientX;
      touchY = e.clientY;
      touchTime = performance.now() / 1000;
    });
  /** @param {Brush} c @param {number} t @param {number} w @param {number} h */
  function radiate(c, t, w, h) {
    const age = t - touchTime;
    if (age < 0 || age > 3) return;
    c.save();
    for (let i = 0; i < 4; i++) {
      const u = age - i * 0.18;
      if (u < 0) continue;
      c.strokeStyle = 'rgba(229,251,255,' + (1 - age / 3) * 0.54 + ')';
      c.lineWidth = 0.95;
      c.beginPath();
      c.ellipse(touchX, touchY, w * 0.06 * Math.sqrt(u), h * 0.017 * Math.sqrt(u), 0, 0, tau);
      c.stroke();
    }
    c.restore();
  }
  const canvas = document.createElement('canvas');
  canvas.className = 'habitat';
  layer.append(canvas);
  const c = canvas.getContext('2d');
  let w = 0,
    h = 0,
    scale = 1,
    x = 0,
    y = 0;
  function resize() {
    w = layer.clientWidth;
    h = layer.clientHeight;
    if (layer.classList.contains('horizon-art'))
      layer.classList.toggle('portrait-art', w < h * 0.94);
    const style = getComputedStyle(layer);
    scale = Math.max(w / 800, h / 450);
    x = ((w - scale * 800) * parseFloat(style.backgroundPositionX)) / 100;
    y = ((h - scale * 450) * parseFloat(style.backgroundPositionY)) / 100;
    canvas.width = w;
    canvas.height = h;
  }

  /** @param {number} time @param {Grove|undefined} state @param {import('./landscape.mjs').Clock} clock */
  function paint(time, state, clock) {
    if (!c || !w || !h) return;
    const isTree = layer.classList.contains('canopy-art');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, h);
    const prefs = document.documentElement.dataset;
    const flowing = prefs.water !== 'false';
    if (!isTree) {
      if (prefs.sky !== 'cinematic')
        landscapeFrame(c, w, h, time, clock, prefs.organic !== 'false');
      lake(c, flowing ? time : 0, w, h, layer.classList.contains('portrait-art'), clock);
      if (prefs.organic !== 'false') petals(c, time, w, h, false);
      if (flowing && time) radiate(c, time, w, h);
      return;
    }
    c.setTransform(scale, 0, 0, scale, x, y);
    orchard ??= blossomTree();
    c.drawImage(orchard, 0, 0, 800, 450);
    currents(c, flowing ? time : 0);
    // Quiet silhouetted sailboat gliding gently back and forth across the moonlit lake.
    const cycle = flowing ? (time * 0.014) % 2 : 0.36;
    const dir = cycle <= 1 ? 1 : -1;
    const p = cycle <= 1 ? cycle : 2 - cycle;
    const bx = 40 + p * 720;
    const by = 376 + Math.sin(p * Math.PI) * 14;
    drawJournalBoat(
      c,
      bx,
      by,
      1.05,
      dir,
      flowing ? time : 0,
      324,
      450,
      'rgba(255,214,186,0.48)',
      0.9
    );
    if (prefs.organic !== 'false') petals(c, time, 800, 450, true);
    if (state) tree(c, time, state);
    if (prefs.organic !== 'false') flight(c, 800, 450, time);
  }
  return { resize, paint };
}

/** Reflections use the same projected coordinates as the sky. Broader and more
 * fragmented near the viewer, broken up by the cross-current from the falls.
 * @param {Brush} c @param {number} t @param {number} w @param {number} h
 * @param {number} shore @param {number} foot @param {import('./landscape.mjs').Clock} clock */
function surfaceLight(c, t, w, h, shore, foot, clock) {
  const { sun, moon, daylight } = clock;
  const film = document.documentElement.dataset.sky === 'cinematic';
  const warm = film ? 1 : Math.max(0, 1 - Math.abs(sun.elevation - 2) / 16);
  const solar = film ? 0.5 : sun.x,
    lunar = moon.x;
  const moonlight = clock.illumination * Math.max(0, Math.min(1, moon.up * 4)) * (1 - daylight);
  const light = daylight * 0.59 + warm;
  c.save();
  c.globalCompositeOperation = 'screen';
  for (const [column, color, intensity] of /** @type {const} */ ([
    [solar, '#ffaf56', warm],
    [lunar, '#ace4ff', moonlight],
    [foot, '#5ccfff', 0.6]
  ])) {
    c.save();
    c.translate(column * w, shore);
    c.scale(w * 0.135, h * 0.226);
    c.globalAlpha = intensity * 0.56;
    glow(c, 0, 0, 1, color);
    c.restore();
  }
  c.globalCompositeOperation = 'lighter';
  const economy = document.documentElement.dataset.quality === 'economy';
  for (let i = 0; i < (w < 600 || economy ? 980 : 2300); i++) {
    const seed = random(i + 190),
      z = (seed + t * (0.026 + 0.012 * random(i + 91))) % 1;
    const depth = z * z;
    const a = random(i + 710),
      s = i % 5 === 0 ? solar + (a - 0.5) * 0.22 : i % 5 === 1 ? foot / w + (a - 0.5) * 0.143 : a;
    if (s < 0.21 + 0.115 * depth || s > 1 - 0.247 * depth) continue;
    const phase = random(i + 141) * tau;
    const swell = Math.cos(s * 28 + depth * 17 - t * 1.9) + 0.5 * Math.sin(phase - t * 3);
    const x = s * w + swell * z * 7;
    const y = shore + (h - shore) * depth + z * Math.sin(phase + t * 2) * 1.4;
    const gold = light * Math.exp(-(((s - solar) / (0.033 + 0.077 * depth)) ** 2));
    const cool =
      0.85 * Math.exp(-(((s - foot / w) / 0.041) ** 2)) +
      moonlight * Math.exp(-(((s - lunar) / 0.065) ** 2));
    c.globalAlpha = Math.min(
      1,
      (0.085 + gold + cool) *
        Math.sin(z * Math.PI) *
        Math.pow(0.5 + 0.5 * Math.cos(phase + swell + t * 2.05), 2)
    );
    c.fillStyle = gold > cool ? (warm > 0.2 ? '#ffbe75' : '#def7ff') : '#81cdfa';
    c.fillRect(x, y, (2 + random(i + 75) * w * 0.031) * z, 0.41 + z * 0.92);
  }
  for (let i = 0; i < 10; i++) {
    const u = (t * 0.32 + random(i + 11)) % 1;
    c.strokeStyle = '#a0dbff';
    c.globalAlpha = 0.14 * Math.sin(Math.PI * u);
    c.beginPath();
    c.ellipse(foot, shore + 3, w * 0.078 * u, h * 0.012 * u, 0, 0.1, 3.02);
    c.stroke();
  }
  c.restore();
}
/** Local falling blossom trajectories share a gust; the trunk stays rooted.
 * @param {Brush} c @param {number} t @param {number} w @param {number} h @param {boolean} garden */
function petals(c, t, w, h, garden) {
  const tall = w < h * 0.94,
    wind = Math.sin(0.87 * t) + 0.44 * Math.sin(1.45 * t);
  const prefs = document.documentElement.dataset;
  const count = prefs.particles === 'off' ? 0 : prefs.particles === 'soft' ? 12 : 34;
  for (let i = 0; i < count; i++) {
    const n = random(i + 52),
      u = (random(i + 83) + t * (0.031 + n * 0.038)) % 1;
    const x =
      w *
      ((garden ? 0.46 : 0.014) +
        random(i + 107) * 0.19 +
        0.21 * u +
        wind * 0.021 +
        Math.sin(12 * u + i) * 0.027);
    const y = h * ((tall ? 0.58 : 0.105) + u * (tall ? 0.196 : 0.65));
    const scale = (0.6 + n * n * 2.9) * Math.min(1.25, w / 700 + 0.3);
    c.save();
    c.translate(x, y);
    c.rotate(7 * u + wind * 0.4 + 4 * n);
    c.globalAlpha = Math.sin(Math.PI * u) * 0.86;
    c.scale(scale, scale * (0.15 + 0.85 * Math.abs(Math.cos(t * 1.8 + i))));
    c.beginPath();
    c.moveTo(-1, 0);
    c.quadraticCurveTo(0.1, -0.96, 1, 0.1);
    c.quadraticCurveTo(0.28, 1, -1, 0);
    c.fillStyle = i % 2 ? '#ffbbd1' : '#fff5e8';
    c.fill();
    c.restore();
  }
}
