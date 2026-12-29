// Volumetric galaxy plate synthesizer using multi-octave domain-warped FBM gas,
// asymmetric barred/unbarred spiral structure, Beer-Lambert dust absorption,
// H-II star-forming nebulae and crisp embedded star clusters.
// Builds two unmistakably distinct real-style galaxies: Milky Way (SBbc) & Andromeda (M31).
function galaxyValueNoise(seed) {
  const rng = random(seed),
    tab = new Float32Array(256 * 256);
  for (let i = 0; i < tab.length; i++) tab[i] = rng();
  const sample = (x, y) => {
    const ix = Math.floor(x),
      iy = Math.floor(y),
      fx = ease(x - ix),
      fy = ease(y - iy);
    const x0 = ix & 255,
      x1 = (ix + 1) & 255,
      y0 = (iy & 255) << 8,
      y1 = ((iy + 1) & 255) << 8;
    const a = tab[y0 + x0] + (tab[y0 + x1] - tab[y0 + x0]) * fx;
    const b = tab[y1 + x0] + (tab[y1 + x1] - tab[y1 + x0]) * fx;
    return a + (b - a) * fy;
  };
  return (x, y, octaves = 5) => {
    let sum = 0,
      amp = 0.5,
      norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += amp * sample(x, y);
      norm += amp;
      const nx = x * 1.88 - y * 1.07 + 11.3;
      const ny = x * 1.07 + y * 1.88 + 7.1;
      x = nx;
      y = ny;
      amp *= 0.5;
    }
    return sum / norm;
  };
}

// Unified YUTORI obsidian-twilight + champagne-gold + ice-blue cosmic palette.
// Every visit keeps unique spiral geometry, seed, drift & sound key while staying
// unmistakably within one seamless, continuous film aesthetic from eclipse to Today.
const galaxyMoods = [
  {
    id: 'obsidian-gold',
    core: [1.0, 0.9, 0.74],
    arm: [0.68, 0.8, 0.98],
    hii: [0.84, 0.62, 0.74],
    dust: [0.09, 0.065, 0.05],
    stars: ['196,220,255', '255,236,198', '238,244,255', '255,216,168']
  },
  {
    id: 'twilight-silver',
    core: [1.0, 0.92, 0.79],
    arm: [0.72, 0.82, 0.97],
    hii: [0.8, 0.68, 0.82],
    dust: [0.085, 0.065, 0.058],
    stars: ['206,226,255', '255,240,208', '242,246,255', '248,220,182']
  },
  {
    id: 'deep-champagne',
    core: [1.0, 0.89, 0.7],
    arm: [0.74, 0.81, 0.95],
    hii: [0.88, 0.64, 0.68],
    dust: [0.1, 0.07, 0.048],
    stars: ['192,218,255', '255,232,190', '236,242,255', '255,210,160']
  }
];

function chooseMood() {
  const key = 'yutori.cosmos.mood';
  let idx = Math.floor(Math.random() * galaxyMoods.length);
  try {
    const saved = Number(localStorage.getItem(key));
    if (Number.isInteger(saved) && saved >= 0 && saved < galaxyMoods.length) idx = saved;
    localStorage.setItem(key, String((idx + 1) % galaxyMoods.length));
  } catch {}
  return galaxyMoods[idx];
}

// Soft gas & Beer-Lambert dust base ONLY (no baked static bright white dots!).
// Living stars orbit independently around each galaxy's own 3D axis in real time.
function renderGalaxyPlate(kind, size, mood, seedOffset = 0) {
  const isM31 = kind === 'andromeda';
  const fbm = galaxyValueNoise((isM31 ? 4109 : 7321) + seedOffset);
  const fbm2 = galaxyValueNoise((isM31 ? 9923 : 2153) + seedOffset);
  const plate = buffer(size),
    ctx = plate.getContext('2d'),
    img = ctx.createImageData(size, size),
    d = img.data;
  const half = size / 2;

  for (let py = 0; py < size; py++) {
    const ny = (py + 0.5 - half) / half;
    for (let px = 0; px < size; px++) {
      const nx = (px + 0.5 - half) / half;
      const qx = fbm(nx * 2.8 + 1.7, ny * 2.8 + 4.2, 4) - 0.5;
      const qy = fbm(nx * 2.8 + 8.3, ny * 2.8 + 2.8, 4) - 0.5;
      const wx = nx + qx * 0.11;
      const wy = ny + qy * 0.11;
      const r = sqrt(wx * wx + wy * wy);
      if (r > 1.02) continue;

      const edgeFade = ease((1.0 - r) / 0.28);
      const theta = Math.atan2(wy, wx);
      const cloud = fbm(wx * 5.8 + 3.1, wy * 5.8 + 7.4, 5);
      const fine = fbm2(wx * 12.5 + qx * 2.2, wy * 12.5 + qy * 2.2, 4);
      const clump = Math.pow(clamp((cloud * 0.65 + fine * 0.35 - 0.28) * 1.9), 1.35);

      let red = 0,
        green = 0,
        blue = 0;

      if (!isM31) {
        const ca = cos(0.45),
          sa = sin(0.45);
        const bx = wx * ca + wy * sa,
          by = -wx * sa + wy * ca;
        const bar = Math.exp(-(((bx / 0.19) ** 2 + (by / 0.062) ** 2)));
        const bulge = Math.exp(-r * 8.2) * 0.92 + Math.exp(-r * 3.6) * 0.3 + bar * 0.44;
        const logR = Math.log(r + 0.085);
        const pitch = 3.35;
        const armPhase1 = theta - logR * pitch;
        const armPhase2 = theta - logR * pitch + Math.PI * 0.5;
        const major = Math.pow(0.5 + 0.5 * cos(armPhase1 * 2), 2.85);
        const minor = Math.pow(0.5 + 0.5 * cos(armPhase2 * 2), 3.6) * 0.48;
        const diskBase = Math.exp(-r * 2.95) * 0.22;
        const arms = (major + minor) * Math.exp(-r * 1.38) * (0.55 + 0.9 * clump);
        const totalDisk = diskBase * (0.7 + 0.45 * cloud) + arms * 0.88;
        const dustPhase = theta - logR * pitch - 0.34;
        const dustRidge = Math.pow(0.5 + 0.5 * cos(dustPhase * 2), 4.6);
        const dustNoise = Math.pow(clamp((fine - 0.26) * 1.85), 1.35);
        const dustDepth =
          (dustRidge * 1.75 + (1 - major) * 0.14) *
          dustNoise *
          Math.exp(-r * 1.35) *
          ease((r - 0.06) / 0.08);
        const transmit = Math.exp(-dustDepth * 1.45);
        const hii =
          Math.pow(clamp(fine - 0.62) * 3.2, 1.8) *
          major *
          ease((r - 0.14) / 0.12) *
          (1 - ease((r - 0.72) / 0.24));
        const mixArm = ease(r / 0.55);
        red =
          (bulge * mood.core[0] +
            totalDisk * (mood.core[0] * (1 - mixArm) + mood.arm[0] * mixArm) +
            hii * mood.hii[0] * 0.8) *
          transmit;
        green =
          (bulge * mood.core[1] +
            totalDisk * (mood.core[1] * (1 - mixArm) + mood.arm[1] * mixArm) +
            hii * mood.hii[1] * 0.8) *
          transmit;
        blue =
          (bulge * mood.core[2] +
            totalDisk * (mood.core[2] * (1 - mixArm) + mood.arm[2] * mixArm) +
            hii * mood.hii[2] * 0.8) *
          transmit;
        red += dustDepth * mood.dust[0] * Math.exp(-r * 2.2);
        green += dustDepth * mood.dust[1] * Math.exp(-r * 2.2);
        blue += dustDepth * mood.dust[2] * Math.exp(-r * 2.2);
      } else {
        const core = Math.exp(-r * 11.5) * 1.15 + Math.exp(-r * 4.4) * 0.44;
        const logR = Math.log(r + 0.085);
        const m31Pitch = 2.6;
        const armPhase = theta - logR * m31Pitch;
        const ringFreq = r * 26.0 + (cloud - 0.5) * 2.4;
        // Consistent spiral winding sign between rings, arms, and dust lanes.
        const spiralRing = 0.5 + 0.5 * cos(ringFreq - theta * 2.0);
        const blueArm =
          Math.pow(0.5 + 0.5 * cos(armPhase * 2.0), 2.4) *
          Math.exp(-r * 1.45) *
          (0.58 + 0.88 * clump);
        const smoothDisk =
          Math.exp(-r * 2.35) * (0.36 + 0.36 * spiralRing) * (0.68 + 0.52 * cloud) + blueArm * 0.62;
        const dustRings = Math.pow(0.5 + 0.5 * cos(armPhase * 2.0 - 0.65), 3.4);
        const dustNoise = clamp((fine - 0.24) * 1.75);
        const dustDepth =
          (dustRings * 1.35 + Math.pow(0.5 + 0.5 * sin(ringFreq - theta * 2.0 + 0.8), 3.6) * 0.55) *
          dustNoise *
          Math.exp(-r * 1.35) *
          ease((r - 0.08) / 0.1);
        const transmit = Math.exp(-dustDepth * 1.35);
        const hii =
          Math.pow(clamp(fine - 0.65) * 3.1, 1.9) *
          ease((r - 0.28) / 0.16) *
          (1 - ease((r - 0.8) / 0.2));
        const outerCool = ease((r - 0.22) / 0.52);
        red =
          (core * mood.core[0] +
            smoothDisk * (mood.core[0] * (1 - outerCool) + mood.arm[0] * outerCool) +
            hii * mood.hii[0] * 0.65) *
          transmit;
        green =
          (core * mood.core[1] +
            smoothDisk * (mood.core[1] * (1 - outerCool) + mood.arm[1] * outerCool) +
            hii * mood.hii[1] * 0.65) *
          transmit;
        blue =
          (core * mood.core[2] +
            smoothDisk * (mood.core[2] * (1 - outerCool) + mood.arm[2] * outerCool) +
            hii * mood.hii[2] * 0.65) *
          transmit;
        red += dustDepth * mood.dust[0] * Math.exp(-r * 2.0);
        green += dustDepth * mood.dust[1] * Math.exp(-r * 2.0);
        blue += dustDepth * mood.dust[2] * Math.exp(-r * 2.0);
      }

      const mapTone = (v) => Math.round(clamp((v / (1 + v * 0.6)) * 255 * edgeFade, 0, 255));
      const j = (py * size + px) * 4;
      d[j] = mapTone(red * 1.05);
      d[j + 1] = mapTone(green * 1.04);
      d[j + 2] = mapTone(blue * 1.06);
      d[j + 3] = Math.round(clamp((Math.max(red, green, blue) * 1.45 + 0.001) * edgeFade, 0, 1) * 255);
    }
  }
  ctx.putImageData(img, 0, 0);

  // M31's iconic dwarf elliptical companions (M32 & M110).
  if (isM31) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    halo(ctx, half * 1.18, half * 0.62, size * 0.055, '248,228,196', 0.42);
    halo(ctx, half * 1.18, half * 0.62, size * 0.016, '255,248,236', 0.85);
    ctx.translate(half * 0.74, half * 1.34);
    ctx.scale(1.35, 0.78);
    halo(ctx, 0, 0, size * 0.05, '232,218,200', 0.28);
    halo(ctx, 0, 0, size * 0.014, '252,242,226', 0.65);
    ctx.restore();
  }
  return plate;
}

// Generate dense, razor-crisp, independently orbiting 3D star-dust particles
// + glowing knots locked to each galaxy's exact spiral density-wave geometry.
// Stars orbit smoothly along Keplerian paths while brightening as they pass
// through the luminous gas arms and softening inside the dark dust lanes!
function makeGalaxyStars(count, kind, seed) {
  const isM31 = kind === 'andromeda';
  const rng = random(seed);
  const bell = () => rng() + rng() + rng() - 1.5;
  const pitch = isM31 ? 2.6 : 3.35;
  const numArms = isM31 ? 2 : 4;
  const out = new Float32Array(count * 9);
  for (let i = 0; i < count; i++) {
    const k = i * 9;
    const core = rng() < 0.22;
    const r = core ? 0.015 + 0.19 * rng() ** 1.5 : 0.085 + 0.8 * rng() ** 1.08;
    // Weight Milky Way stars toward the 2 major grand-design arms (0 & 2) matching the gas plate.
    const arm = isM31
      ? Math.floor(rng() * 2)
      : rng() < 0.72
        ? rng() < 0.5
          ? 0
          : 2
        : rng() < 0.5
          ? 1
          : 3;
    const logR = Math.log(r + 0.085);
    const armOffset = bell() * (core ? 2.2 : isM31 ? 0.36 : 0.26 + 0.12 * r);
    const baseAngle = (arm * TAU) / numArms + logR * pitch + armOffset;
    // Gentle Keplerian differential flow inside the inclined plate plane.
    const omega = (isM31 ? -0.055 : 0.065) / sqrt(r + 0.14);
    out[k] = r;
    out[k + 1] = baseAngle;
    out[k + 2] = bell() * (core ? 0.05 : 0.012 + 0.018 * r); // 3D vertical thickness
    out[k + 3] = omega;
    out[k + 4] = pow(rng(), 2.9); // exponential star brightness distribution
    out[k + 5] = core ? 1 : rng() < 0.12 ? 3 : rng() < 0.54 ? 0 : 2; // color index
    out[k + 6] = rng() * TAU; // twinkle phase
    out[k + 7] = 0.9 + rng() * 2.2; // twinkle frequency
    out[k + 8] = logR * pitch; // spiral reference phase at radius r
  }
  return out;
}

function spiralProjector(low, mood, glows, visitSeed) {
  const size = low ? 420 : 560;
  const offset = visitSeed % 997;
  let mw = null,
    m31 = null,
    mwStars = null,
    m31Stars = null;
  const colors = mood.stars.map((rgb) => 'rgb(' + rgb + ')');
  function ensureMW() {
    if (!mw) {
      mw = renderGalaxyPlate('milkyway', size, mood, offset);
      mwStars = makeGalaxyStars(low ? 1500 : 3800, 'milkyway', visitSeed + 11);
    }
    return mw;
  }
  function ensureM31() {
    if (!m31) {
      m31 = renderGalaxyPlate('andromeda', size, mood, offset + 137);
      m31Stars = makeGalaxyStars(low ? 1050 : 2600, 'andromeda', visitSeed + 73);
    }
    return m31;
  }

  function drawOrbitingStars(c, list, time, diameter, ct, st, plateSpin, spinRate) {
    const half = diameter * 0.5;
    c.save();
    c.globalCompositeOperation = 'lighter';
    const baseAlpha = c.globalAlpha;
    const cp = cos(plateSpin),
      sp = sin(plateSpin);
    for (let i = 0; i < list.length; i += 9) {
      const r = list[i];
      // Differential flow relative to the gas plate — keeps stars strictly inside the same plane.
      const localAngle = list[i + 1] + time * list[i + 3] * spinRate;
      const z = list[i + 2];
      // Rotate in-plane by (localAngle + plateSpin), then foreshorten by the EXACT same ct as the plate!
      const ox = r * cos(localAngle);
      const oy = r * sin(localAngle);
      const lx = ox * cp - oy * sp;
      const ly = ox * sp + oy * cp;
      const px = lx * half;
      const py = (ly * ct - z * st) * half;
      const depthFade = 0.72 + 0.28 * clamp(0.5 + ly * 0.5);
      // Physical density-wave brightness: stars glow brightest RIGHT on the 2 major spiral gas arms
      // and soften naturally across the inter-arm dust lanes — never forming a detached hoop!
      const armRidge = 0.5 + 0.5 * cos((localAngle - list[i + 8]) * 2.0);
      const coreBoost = r < 0.24 ? 1 : 0.28 + 0.72 * Math.pow(armRidge, 1.5);
      const densityShimmer = 0.76 + 0.24 * sin(list[i + 1] * 2.0 - time * 0.48 + r * 4.2);
      const twinkle = 0.62 + 0.38 * sin(time * list[i + 7] + list[i + 6]);
      const bright = list[i + 4];
      const alpha =
        baseAlpha * (0.14 + 0.84 * bright) * coreBoost * densityShimmer * twinkle * depthFade;
      if (alpha < 0.03) continue;
      c.globalAlpha = alpha;
      const cIdx = list[i + 5];
      if (bright > 0.52) {
        // Rare bright beacon stars get a delicate pinpoint Airy halo (never blurry cotton balls).
        const gs = 4.5 + bright * (diameter * 0.011);
        c.drawImage(glows[cIdx], px - gs / 2, py - gs / 2, gs, gs);
      } else if (bright > 0.16) {
        // Crisp 1.1px circular resolved star.
        c.fillStyle = colors[cIdx];
        c.fillRect(px - 0.65, py - 0.65, 1.3, 1.3);
      } else {
        // Fine sparkling sub-pixel star-dust river!
        c.fillStyle = colors[cIdx];
        c.fillRect(px, py, 0.95, 0.95);
      }
    }
    c.restore();
  }

  return {
    prewarmMW: ensureMW,
    prewarmM31: ensureM31,
    drawMilkyWay(c, time, x, y, diameter, tilt, roll) {
      ensureMW();
      const ct = Math.max(0.26, cos(tilt));
      const st = sin(tilt);
      const plateSpin = time * 0.014;
      const baseAlpha = c.globalAlpha;
      c.save();
      c.translate(x, y);
      c.rotate(roll);
      // Scale (tilt plane) FIRST, then rotate INSIDE the tilted plane so gas & stars NEVER diverge!
      c.save();
      c.globalAlpha = baseAlpha * 0.68;
      c.scale(1, ct);
      c.rotate(plateSpin);
      c.drawImage(mw, -diameter / 2, -diameter / 2, diameter, diameter);
      c.restore();
      drawOrbitingStars(c, mwStars, time, diameter, ct, st, plateSpin, 0.16);
      c.restore();
    },
    drawAndromeda(c, time, x, y, diameter, roll) {
      ensureM31();
      const m31Tilt = 1.22; // ~70 deg oblique inclination unique to M31
      const ct = Math.max(0.26, cos(m31Tilt));
      const st = sin(m31Tilt);
      const plateSpin = -time * 0.01;
      const baseAlpha = c.globalAlpha;
      c.save();
      c.translate(x, y);
      c.rotate(roll);
      // Exact shared plane transform: translate -> rotate(roll) -> scale(1, ct) -> rotate(plateSpin).
      c.save();
      c.globalAlpha = baseAlpha * 0.72;
      c.scale(1, ct);
      c.rotate(plateSpin);
      c.drawImage(m31, -diameter / 2, -diameter / 2, diameter, diameter);
      c.restore();
      drawOrbitingStars(c, m31Stars, time, diameter, ct, st, plateSpin, 0.14);
      c.restore();
    },
    get plates() {
      return { mw: ensureMW(), m31: ensureM31() };
    }
  };
}

function lightVoyage(canvas, story) {
  const c = canvas.getContext('2d');
  // Fresh unique visit seed + curated cosmic mood every time someone visits!
  const visitSeed = 1 + Math.floor(Math.random() * 2147483645);
  const rng = random(visitSeed);
  const mood = chooseMood();
  const gravity = story === 'gravity',
    home = story === 'home';
  const side = rng() < 0.5 ? -1 : 1;
  const rollOffset = (rng() - 0.5) * 0.52 + (home ? -0.35 : gravity ? 0.2 : 0);
  // Keep wind-shear time bounded so clouds never smear into horizontal stripes.
  const longitude = rng() * 14;
  const phase = rng() * TAU;
  // Every star particle owns its own independent 3D position, velocity vector,
  // gentle orbital drift axis, brightness, color temperature and twinkle frequency!
  const field = Array.from({ length: 900 }, () => {
    const dir = rng() * TAU;
    const spd = 0.002 + rng() * 0.011;
    const depth = 0.25 + rng() * 0.75;
    return [
      rng(), // x [0..1]
      rng(), // y [0..1]
      depth, // depth parallax
      cos(dir) * spd * depth, // independent vx
      sin(dir) * spd * depth, // independent vy
      pow(rng(), 2.6), // brightness
      Math.floor(rng() * 4), // color index
      rng() * TAU, // phase
      0.7 + rng() * 2.2 // twinkle frequency
    ];
  });
  const stars = Array.from({ length: 2000 }, () => [rng() - 0.5, rng() - 0.5, rng(), rng(), rng()]);
  // Silky optical Airy-disc star glow sprites themed to this visit's cosmic mood!
  const glows = mood.stars.map((rgb) => {
    const sprite = buffer(32),
      g = sprite.getContext('2d');
    halo(g, 16, 16, 16, rgb, 0.38);
    halo(g, 16, 16, 6.2, rgb, 0.76);
    disc(g, 16, 16, 1.15, '#ffffff');
    return sprite;
  });
  let galaxy,
    elliptical,
    neighbours,
    last = -1;
  // Restrained photometric light trace — hairline thin starlight pulse instead
  // of thick neon-cyan laser beams between planets and galaxies.
  function lightTrace(x, y, bx, by, progress, rgb = '246,238,220', widthScale = 1) {
    if (progress <= 0) return;
    const dx = bx - x,
      dy = by - y,
      full = Math.hypot(dx, dy),
      d = full * progress;
    if (full < 1) return;
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.translate(x, y);
    c.rotate(Math.atan2(dy, dx));
    // Subtle full-path photometric guide line (very faint dashed/hairline).
    c.strokeStyle = 'rgba(' + rgb + ',0.09)';
    c.lineWidth = 0.55;
    c.setLineDash([2, 6]);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(full, 0);
    c.stroke();
    c.setLineDash([]);
    // Travelling photon pulse with delicate inverse-tail fade.
    const tail = Math.min(d, Math.max(24, full * 0.28));
    const beam = c.createLinearGradient(d - tail, 0, d, 0);
    beam.addColorStop(0, 'rgba(' + rgb + ',0)');
    beam.addColorStop(0.75, 'rgba(' + rgb + ',0.38)');
    beam.addColorStop(1, 'rgba(255,254,250,0.92)');
    c.strokeStyle = beam;
    c.lineWidth = 0.9 * widthScale;
    c.beginPath();
    c.moveTo(d - tail, 0);
    c.lineTo(d, 0);
    c.stroke();
    // Tiny pinpoint wavefront — never a blinding laser orb.
    halo(c, d, 0, 7 * widthScale, rgb, 0.55);
    disc(c, d, 0, 1.05 * widthScale, '#fffdf9');
    c.restore();
  }
  function backdrop(t, w, h, low, orbitalMode = false, deepStrength = 1) {
    // Keep the EXACT SAME live #sky (Milky Way obsidian-midnight starfield) visible
    // underneath EVERY chapter! Never replace it with a separate colored background.
    if (!orbitalMode) {
      // Gentle obsidian-midnight depth veil keeps the EXACT SAME #sky visible underneath
      // while letting the foreground Milky Way & Andromeda spiral galaxies stand out cleanly.
      c.fillStyle = 'rgba(2,5,13,' + (0.58 + 0.16 * clamp(deepStrength)).toFixed(3) + ')';
      c.fillRect(0, 0, w, h);
    }
    c.save();
    c.globalCompositeOperation = 'lighter';
    const starAlphaScale = orbitalMode ? 0.5 : 0.72;
    const count = low ? 420 : field.length;
    for (let i = 0; i < count; i++) {
      const [x0, y0, depth, vx, vy, bright, colIdx, ph, twFreq] = field[i];
      // Every particle travels along its own unique vector with a subtle orbital curve.
      const fx = ((x0 + vx * t + sin(t * 0.22 * depth + ph) * 0.008 * depth) % 1 + 1) % 1;
      const fy = ((y0 + vy * t + cos(t * 0.19 * depth + ph) * 0.008 * depth) % 1 + 1) % 1;
      const px = fx * w,
        py = fy * h;
      const twinkle = 0.5 + 0.5 * sin(t * twFreq + ph);
      const alpha = (0.14 + 0.8 * bright) * twinkle * starAlphaScale * (0.4 + 0.6 * depth);
      if (alpha < 0.025) continue;
      c.globalAlpha = alpha;
      const gs = (2.4 + 13.5 * bright) * (0.55 + 0.55 * depth);
      c.drawImage(glows[colIdx], px - gs / 2, py - gs / 2, gs, gs);
    }
    c.restore();
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
  }
  function farField(t, w, h, avoid = []) {
    if (!neighbours) {
      // Rich Hubble/JWST-style deep field using BOTH distinct plates + warm ellipticals & edge-on disks.
      elliptical = buffer(96);
      const eg = elliptical.getContext('2d');
      halo(eg, 48, 48, 42, '232,208,174', 0.42);
      halo(eg, 48, 48, 20, '252,238,214', 0.72);
      halo(eg, 48, 48, 6, '255,252,245', 0.95);
      neighbours = [galaxy.plates.mw, galaxy.plates.m31, elliptical];
    }
    const arrive = ease((t - 23.8) / 2.6);
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 150; i++) {
      const [x, y, z, b, k] = stars[i + 1800];
      const depth = 0.46 + z * 1.15 + (t - 24) * 0.065;
      const d = (Math.min(w, h) * (0.015 + b ** 5 * 0.11)) / depth;
      if (d < 2) continue;
      const gx = w * (0.5 + (1.42 * x) / depth);
      const gy = h * (0.5 + (1.42 * y) / depth);
      // Keep distant background galaxies clear of foreground Milky Way & Andromeda disks.
      if (avoid.some(([ax, ay, ar]) => Math.hypot(gx - ax, gy - ay) < ar)) continue;
      c.save();
      c.translate(gx, gy);
      c.rotate(k * TAU);
      c.scale(1, i % 5 === 0 ? 0.16 : 0.34 + 0.6 * z);
      c.globalAlpha = arrive * (0.2 + 0.48 * b) * clamp(d / 12, 0.3, 1);
      c.drawImage(neighbours[i % 3], -d / 2, -d / 2, d, d);
      c.restore();
    }
    c.restore();
  }
  // Track an illustrative Sun in the Orion Spur using the exact same projection & spin as the Milky Way plate.
  function trackSun(t, x, y, diameter, tilt, roll) {
    const plateSpin = t * 0.014;
    const angle = plateSpin + (t - 18) * 0.008 - 0.62;
    c.save();
    c.translate(x, y);
    c.rotate(roll);
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = ease((t - 17.2) / 0.85) * (1 - ease((t - 21.1) / 0.85));
    const px = cos(angle) * diameter * 0.25;
    const py = sin(angle) * diameter * 0.25 * Math.max(0.26, cos(tilt));
    halo(c, px, py, 16, '255,204,112', 0.72);
    disc(c, px, py, 2.2, '#fff6da');
    c.beginPath();
    c.arc(px, py, 8 + 1.5 * sin(t * 2.5), 0, TAU);
    c.strokeStyle = 'rgba(255,228,168,0.72)';
    c.lineWidth = 0.85;
    c.stroke();
    c.restore();
  }
  function deepSpace(t, w, h, low, realAge = t) {
    // 12.0 -> 24.5 (24s -> 49s): Milky Way -> Andromeda -> Wider Universe.
    // Smoothly fades out at 23.6 -> 26.2 as we glide BACK INSIDE the living YUTORI universe!
    const deepStrength = ease((t - 18.0) / 4.0);
    backdrop(realAge, w, h, low, false, deepStrength);
    if (t < 11.8) return;
    galaxy ??= spiralProjector(low, mood, glows, visitSeed);
    const u = Math.min(w, h),
      split = ease((t - 16.8) / 3.0),
      beyond = ease((t - 20.6) / 3.0);
    // Serene continuous pull-back camera with live orbiting stars inside each galaxy.
    const a = w * (0.5 - side * (0.28 * split + 0.16 * beyond)),
      b = h * (0.5 + 0.15 * split + 0.1 * beyond);
    const mwSize = u * (1.38 - 0.24 * ease((t - 12.6) / 4.2) - 0.64 * split - 0.18 * beyond);
    const x = w * (0.5 + side * (0.42 - 0.17 * split - 0.17 * beyond)),
      y = h * (0.18 + 0.16 * split + 0.08 * beyond);
    const m31Size = u * (0.34 + 0.38 * split - 0.2 * beyond);
    if (t > 20.2) farField(t, w, h, [[a, b, mwSize * 0.56], [x, y, m31Size * 0.46]]);
    const endFade = 1 - ease((t - 23.6) / 2.4);
    c.globalAlpha = ease((t - 11.8) / 1.6) * endFade;
    const turn = ease((t - 11.8) / 5.4);
    const tilt = gravity ? 0.52 + 0.36 * turn : 0.78 - (home ? 0.34 : 0.22) * turn;
    const roll = rollOffset * 0.45 - 0.18 - side * 0.22 * split;
    galaxy.drawMilkyWay(c, realAge, a, b, mwSize, tilt, roll);
    if ((home || gravity) && t < 18.2) trackSun(realAge, a, b, mwSize, tilt, roll);
    if (split > 0) {
      c.globalAlpha = split * endFade;
      galaxy.drawAndromeda(c, realAge, x, y, m31Size, -0.56 * side);
      if (story === 'light' && t < 22.0) {
        c.globalAlpha = split * (1 - ease((t - 21.0) / 1)) * endFade;
        lightTrace(a, b, x, y, ease((t - 17.6) / 2.8), '236,240,252', 1.1);
      }
    }
    c.globalAlpha = 1;
  }
  function draw(age, w, h, low, model, weather, scale, drift, duration = 60, hour = 7.55) {
    // One clean 30-unit choreography mapped across the full 60s voyage:
    //   0.0 -> 2.8  (0s–5.5s):   First light eclipse opening cleanly from unified frame 1
    //   2.8 -> 11.8 (5.5s–23.6s): Awakening Solar System (NO duplicate Earth zoom yo-yo!)
    //   11.8 -> 24.5 (23.6s–49s): Milky Way -> Andromeda -> Wider Universe on same #sky
    //   24.5 -> 30.0 (49s–60s):   Return dive BACK INSIDE the living YUTORI universe -> gather into lotus!
    const t = age * (30 / Math.max(1, duration));
    const space = ease((t - 11.4) / 2.2) * (1 - ease((t - 23.6) / 2.6));
    const solar = t >= 7.2 && t < 11.8;
    const visible = space > 0 || solar;
    canvas.hidden = !visible;
    if (!visible) return false;
    const q = Math.min(devicePixelRatio || 1, 1.6, sqrt((low ? 980000 : 2200000) / (w * h)));
    const width = Math.round(w * q),
      height = Math.round(h * q);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      last = -1;
    }
    const cover = space > 0.99;
    if (cover && age >= last && age - last < (low ? 0.049 : 0.031)) return cover;
    last = age;
    c.setTransform(q, 0, 0, q, 0, 0);
    c.clearRect(0, 0, w, h);
    // Staggered silent pre-warming during the calm Solar System shot eliminates
    // any frame hitch when the Milky Way and Andromeda enter view!
    if (t > 8.6 && !galaxy) galaxy = spiralProjector(low, mood, glows, visitSeed);
    if (t > 8.6 && galaxy) galaxy.prewarmMW();
    if (t > 10.0 && galaxy) galaxy.prewarmM31();
    if (space > 0) {
      deepSpace(t, w, h, low, age);
      canvas.style.opacity = space;
    } else {
      canvas.style.opacity = 1;
      c.translate(w / 2 + drift, h / 2);
      c.scale(scale, scale);
      c.translate(-w / 2, -h / 2);
      const [sun, earth, saturn] = model.bodies;
      const planets = model.satellites;
      const f = ease((t - 7.5) / 3.4);
      canvas.style.opacity = 1 - ease((t - 11.0) / 0.65);
      if (story === 'light') {
        const dest = planets[3];
        if (dest) lightTrace(earth.x, earth.y, dest.x, dest.y, f, '255,244,218', 1.2);
      } else if (gravity) {
        // Highlight curved orbital paths cleanly — NO waves radiating out of the Sun,
        // and mask out every planet/Moon/ring silhouette so lines frame worlds, never cross over them.
        c.save();
        c.translate(sun.x, sun.y);
        c.rotate(model.tilt);
        c.globalCompositeOperation = 'lighter';
        const orbitAlpha = sin(Math.PI * f) * 0.34;
        for (const [rx, ry] of [
          [model.ax, model.ay],
          [model.outerX, model.outerY]
        ]) {
          c.strokeStyle = 'rgba(244,230,204,' + orbitAlpha.toFixed(3) + ')';
          c.lineWidth = 1.05;
          c.beginPath();
          c.ellipse(0, 0, rx, ry, 0, 0, TAU);
          c.stroke();
        }
        c.restore();
        c.save();
        c.globalCompositeOperation = 'destination-out';
        const punch = (bx, by, rx, ry = rx, rot = 0) => {
          c.save();
          c.translate(bx, by);
          if (rot) c.rotate(rot);
          c.scale(rx, ry);
          const g = c.createRadialGradient(0, 0, 0.72, 0, 0, 1);
          g.addColorStop(0, 'rgba(0,0,0,1)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          c.fillStyle = g;
          c.fillRect(-1, -1, 2, 2);
          c.restore();
        };
        punch(sun.x, sun.y, sun.r * 1.25);
        punch(earth.x, earth.y, earth.r * 1.48);
        punch(model.moon.x, model.moon.y, Math.max(model.moon.r * 1.9, 14));
        punch(saturn.x, saturn.y, saturn.r * 2.55, saturn.r * 1.22, -0.36);
        if (Array.isArray(planets)) {
          for (const pl of planets) punch(pl.x, pl.y, pl.r * 1.65);
        }
        c.restore();
      } else {
        const ordered = [
          planets[0],
          planets[1],
          earth,
          planets[2],
          planets[3],
          saturn,
          planets[4],
          planets[5]
        ];
        for (let i = 0; i < ordered.length; i++) {
          const point = ordered[i];
          if (!point) continue;
          const intensity = ease((t - 7.5 - i * 0.34) / 0.3);
          if (intensity) halo(c, point.x, point.y, point.r * 1.45, '255,232,190', intensity * 0.34);
        }
      }
    }

    return cover;
  }
  return {
    draw,
    release() {
      canvas.hidden = true;
      canvas.width = canvas.height = 0;
      galaxy = elliptical = neighbours = null;
      last = -1;
    }
  };
}
