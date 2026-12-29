// Silky, continuous solar eclipse corona rendered procedurally per pixel.
// Uses smooth radial plasma falloff modulated by multi-octave angular streamers
// and sweeping equatorial wings — zero sharp needle spikes or hard polygons.
let coronaPlate;
function eclipseCorona() {
  if (coronaPlate) return coronaPlate;
  const n = 512,
    plate = buffer(n),
    c = plate.getContext('2d'),
    img = c.createImageData(n, n),
    d = img.data;
  const half = n / 2;
  const r0 = n * 0.165;
  // Smooth periodic angular noise using layered harmonics (no seams, no harsh teeth).
  function plasmaWave(a, dist) {
    const twist = dist * 0.48;
    const w1 = 0.5 + 0.5 * sin(a * 2 - 0.35 + twist * 0.3); // broad equatorial wings
    const w2 = 0.5 + 0.5 * sin(a * 3 + 1.1 - twist * 0.5);
    const w3 = 0.5 + 0.5 * cos(a * 5 - 0.8 + twist * 0.85);
    const w4 = 0.5 + 0.5 * sin(a * 9 + 2.2 - twist * 1.1);
    const w5 = 0.5 + 0.5 * cos(a * 14 - 1.7 + twist * 1.3);
    const equat = 0.55 + 0.72 * pow(Math.abs(cos(a + 0.18)), 1.6);
    const silk = 0.42 * w1 + 0.24 * w2 + 0.16 * w3 + 0.11 * w4 + 0.07 * w5;
    return (0.48 + 0.92 * silk) * equat;
  }
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = x + 0.5 - half,
        dy = y + 0.5 - half;
      const rad = sqrt(dx * dx + dy * dy);
      if (rad < r0 * 0.9 || rad > half) continue;
      const dist = Math.max(0, (rad - r0) / r0);
      const a = Math.atan2(dy, dx);
      // True inverse-power solar corona falloff (straight RGB + smooth alpha only —
      // avoids double-premultiplication cliff so wisps melt seamlessly into black space).
      const struct = plasmaWave(a, dist);
      const baseFalloff = 0.92 / pow(1 + dist * 3.1, 2.05);
      const streamerFalloff = 0.56 / pow(1 + dist * 1.45, 2.3);
      // Sweeping equatorial helmet streamers curving gently off the east & west limbs.
      const lobeE = Math.exp(-(((a - 0.14) / 0.58) ** 2)) * (0.34 / pow(1 + dist * 1.1, 2.15));
      const lobeW =
        Math.exp(-(((Math.abs(a) - Math.PI + 0.2) / 0.64) ** 2)) *
        (0.28 / pow(1 + dist * 1.2, 2.2));
      const fadeEdge = ease((half - rad) / (n * 0.22));
      const innerClip = ease((rad - r0 * 0.94) / (r0 * 0.07));
      const alpha = Math.min(
        1,
        (baseFalloff + streamerFalloff * struct + lobeE + lobeW) * fadeEdge * innerClip
      );
      // Pure chromaticity in RGB (un-premultiplied); warm champagne core -> pearly slate-blue outer veil.
      const cool = ease(dist / 1.15);
      const j = (y * n + x) * 4;
      d[j] = Math.round(255 - 58 * cool);
      d[j + 1] = Math.round(240 - 28 * cool);
      d[j + 2] = Math.round(212 + 34 * cool);
      d[j + 3] = Math.round(alpha * 255);
    }
  }
  c.putImageData(img, 0, 0);
  coronaPlate = plate;
  return plate;
}

// One Moon, from the eclipsed Sun to its calculated position beside Earth.
// Velvety IMAX-style totality opening: silky plasma corona, subtle warm golden
// inner chromosphere, natural diamond ring bloom and obsidian lunar disc.
function revealSun(canvas, w, h, intro, model, terrain) {
  const q = Math.min(devicePixelRatio || 1, 1.5);
  if (canvas.width !== Math.ceil(w * q) || canvas.height !== Math.ceil(h * q)) {
    canvas.width = Math.ceil(w * q);
    canvas.height = Math.ceil(h * q);
  }
  const c = canvas.getContext('2d');
  const r = model ? model.bodies[0].r : Math.min(w, h) * 0.127;
  // Slide the eclipsing Moon solidly off the Sun's grazing limb, then dissolve
  // cleanly before the planets awaken — zero translucent disc, zero floating black planet!
  const slide = ease((intro - 0.05) / 0.34);
  const dx = (-0.095 - 1.2 * slide) * r;
  const dy = (0.045 - 0.04 * slide) * r;
  const radius = r * 0.988;
  const eclipseFade = 1 - ease((intro - 0.31) / 0.1);
  // Keep diamond ring strictly locked to totality/contact — vanish cleanly
  // before the Moon separates so no orphan glint ever floats on the empty rim.
  const glintFade = 1 - ease((intro - 0.025) / 0.085);
  const coronaFade = 1 - ease((intro - 0.04) / 0.14);
  c.setTransform(q, 0, 0, q, (w * q) / 2, (h * q) / 2);
  c.clearRect(-w / 2, -h / 2, w, h);
  c.save();
  // Quiet velvety darkness framing the eclipse so the corona commands the screen.
  if (coronaFade > 0.01) {
    c.save();
    c.globalAlpha = coronaFade * 0.72;
    const veil = c.createRadialGradient(0, 0, r * 0.85, 0, 0, Math.max(w, h) * 0.58);
    veil.addColorStop(0, 'rgba(2,5,13,0.9)');
    veil.addColorStop(0.55, 'rgba(2,5,13,0.52)');
    veil.addColorStop(1, 'rgba(2,5,13,0)');
    c.fillStyle = veil;
    c.fillRect(-w / 2, -h / 2, w, h);
    c.restore();
  }
  // Silky sweeping plasma corona behind the Moon.
  if (coronaFade > 0.01) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = coronaFade * 0.94;
    const coronaSize = (r / 0.165) * 1.01;
    c.rotate(-0.18 + intro * 0.08);
    c.drawImage(eclipseCorona(), -coronaSize / 2, -coronaSize / 2, coronaSize, coronaSize);
    c.restore();
  }
  if (!model) {
    // Unified obsidian-midnight backdrop while textures decode (matches #sky & Today).
    c.save();
    c.globalCompositeOperation = 'destination-over';
    const bg = c.createRadialGradient(0, 0, 0, 0, 0, Math.hypot(w, h) * 0.62);
    bg.addColorStop(0, '#071122');
    bg.addColorStop(0.55, '#030814');
    bg.addColorStop(1, '#02050d');
    c.fillStyle = bg;
    c.fillRect(-w / 2, -h / 2, w, h);
    c.restore();
    // Authentic rich golden-amber limb-darkened photosphere.
    const photo = c.createRadialGradient(0, 0, 0, 0, 0, r);
    photo.addColorStop(0, '#fff7dc');
    photo.addColorStop(0.5, '#ffd982');
    photo.addColorStop(0.76, '#f5a136');
    photo.addColorStop(0.92, '#d46b1a');
    photo.addColorStop(1, '#8c350a');
    disc(c, 0, 0, r, photo);
  }
  // Delicate crimson-rose chromosphere glow peeking just behind the receding limb.
  if (glintFade > 0.02) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = glintFade * 0.42;
    c.strokeStyle = '#ff5464';
    c.lineWidth = Math.max(1.4, r * 0.016);
    c.beginPath();
    c.arc(0, 0, r * 1.004, -0.78, 0.22);
    c.stroke();
    c.restore();
  }
  c.globalAlpha = eclipseFade;
  if (terrain) {
    c.drawImage(terrain, dx - radius, dy - radius, radius * 2, radius * 2);
  } else {
    const earthshine = c.createRadialGradient(
      dx + radius * 0.16,
      dy - radius * 0.12,
      radius * 0.1,
      dx,
      dy,
      radius
    );
    earthshine.addColorStop(0, '#070a10');
    earthshine.addColorStop(0.72, '#030508');
    earthshine.addColorStop(1, '#010204');
    disc(c, dx, dy, radius, earthshine);
  }
  // Whisper-thin warm limb highlight on the Moon's sunlit grazing edge.
  if (glintFade > 0.02) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = glintFade * 0.46;
    c.strokeStyle = 'rgba(255,232,188,0.48)';
    c.lineWidth = 0.8;
    c.beginPath();
    c.arc(dx, dy, radius, -0.92, 0.36);
    c.stroke();
    c.restore();
  }
  // Warm, natural optical diamond ring bloom (no harsh diagonal lines across the Moon).
  if (glintFade > 0.01) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = glintFade;
    const contactAngle = -0.42;
    const gx = r * cos(contactAngle),
      gy = r * sin(contactAngle);
    c.translate(gx, gy);
    halo(c, 0, 0, r * 0.68, '255,204,132', 0.28);
    halo(c, 0, 0, r * 0.34, '255,236,192', 0.56);
    halo(c, 0, 0, r * 0.14, '255,252,240', 0.94);
    disc(c, 0, 0, Math.max(2, r * 0.024), '#fffdf6');
    // Subtle soft horizontal lens bloom fading gracefully outward.
    c.save();
    c.rotate(-0.08);
    c.scale(1, 0.032);
    halo(c, 0, 0, r * 1.15, '255,228,178', 0.22);
    c.restore();
    // Two delicate pinpoint Baily's beads right along the lunar valley rim.
    for (const [da, sz, a] of [
      [-0.1, 0.011, 0.66],
      [0.088, 0.009, 0.52]
    ]) {
      const bx = r * cos(contactAngle + da) - gx;
      const by = r * sin(contactAngle + da) - gy;
      c.globalAlpha = glintFade * a;
      halo(c, bx, by, r * 0.06, '255,220,162', 0.58);
      disc(c, bx, by, Math.max(0.9, r * sz), '#fff8e8');
    }
    c.restore();
  }
  c.restore();
}

// Cache the near side once as a razor-clean, anti-aliased sphere.
// No synthetic jagged rim bumps or hard step boundaries.
function lunarCloseup(maps) {
  const n = 512,
    layer = buffer(n),
    ctx = layer.getContext('2d');
  const image = ctx.createImageData(n, n);
  for (let i = 0; i < n * n; i++) {
    const x = ((i % n) + 0.5) * (2 / n) - 1;
    const y = (Math.floor(i / n) + 0.5) * (2 / n) - 1;
    const rad = sqrt(x * x + y * y);
    if (rad > 1) continue;
    const z = sqrt(Math.max(0, 1 - rad * rad));
    const u = Math.min(maps.width - 1, Math.floor((0.5 + Math.atan2(x, z) / TAU) * maps.width));
    const v = Math.min(maps.height - 1, Math.floor((0.5 + Math.asin(clamp(y, -1, 1)) / Math.PI) * maps.height));
    const albedo = maps.dust[v * maps.width + u];
    // Smooth subtle cool earthshine revealing lunar maria cleanly.
    const tone = albedo * (0.042 + 0.052 * z) + 2;
    const edgeAlpha = clamp((1 - rad) * (n * 0.36), 0, 1);
    const j = i * 4;
    image.data[j] = tone * 0.8;
    image.data[j + 1] = tone * 0.9;
    image.data[j + 2] = tone * 1.12;
    image.data[j + 3] = Math.round(edgeAlpha * 255);
  }
  ctx.putImageData(image, 0, 0);
  return layer;
}
function universeRenderer(art, scene, sky, light, photosphere) {
  const c = scene.getContext('2d'),
    rand = random(5405),
    maps = surfaceMaps(art);
  const detail = solarDetail(photosphere, maps);
  let gpu,
    accelerated = false,
    trace = 1;
  const focus = [0, 0, 0];
  try {
    gpu = lightPass(light, art);
  } catch (error) {
    console.warn('Using canvas lighting', error);
    light.hidden = true;
  }
  const moonImage = buffer(84),
    moonCtx = moonImage.getContext('2d');
  let phaseCache = null,
    moonAngle = -100,
    lineFade = 0,
    lastSceneTime = 0;
  const rings = [ice(false), ice(true)],
    dust = Array.from({ length: 2600 }, () => [rand(), rand(), rand(), rand()]);
  // Cache the soft shadow independently of ring detail. The same map
  // shades the two layers, including ice passing in front of the globe.
  const iceLayer = buffer(800, 260),
    iceCtx = iceLayer.getContext('2d');
  const mask = buffer(240, 78),
    maskCtx = mask.getContext('2d');
  const tint = maskCtx.createImageData(240, 78);
  let maskAngle = -100;
  function shadeRings(angle, lx, ly) {
    if (Math.abs(angle - maskAngle) < 0.008) return;
    maskAngle = angle;
    for (let i = 0; i < 240 * 78; i++) {
      const x = ((i % 240) - 119.5) / 49.5,
        y = (Math.floor(i / 240) - 38.5) / 49.5;
      tint.data[4 * i + 3] = 255 * ringShadow(x, y, lx, ly);
    }
    maskCtx.putImageData(tint, 0, 0);
  }
  const vapor = buffer(64);
  halo(vapor.getContext('2d'), 32, 32, 32, '143,203,255');
  const motes = buffer(32);
  halo(motes.getContext('2d'), 16, 16, 16, '247,223,181');
  const orbitBuf = buffer(1),
    orbitCtx = orbitBuf.getContext('2d');
  let w, h, q, spheres;
  let lastCap;
  function size(width, height, low) {
    const ratio = Math.min(devicePixelRatio || 1, low ? 1 : 1.7, sqrt((low ? 930000 : 2100000) / (width * height)));
    const cap = low ? 176 : 352;
    if (width === w && height === h && q === ratio && cap === lastCap) return;
    lastCap = cap;
    w = width;
    h = height;
    q = ratio;
    scene.width = Math.ceil(w * q);
    scene.height = Math.ceil(h * q);
    orbitBuf.width = scene.width;
    orbitBuf.height = scene.height;
    c.setTransform(q, 0, 0, q, 0, 0);
    skyArt(sky, w, h, q, art);
    spheres = [0.23, 0.19, 0.098].map((n, i) =>
      sphere(Math.ceil(clamp(Math.min(w, h) * q * n, 96, i === 0 ? (low ? 288 : 512) : cap)), i, maps)
    );
  }
  function track(oc, x, y, rx, ry, tilt, t, small, low, bright) {
    oc.save();
    oc.translate(x, y);
    oc.rotate(tilt);
    oc.globalCompositeOperation = 'lighter';
    const depth = oc.createLinearGradient(0, -ry, 0, ry);
    depth.addColorStop(0, '#c8d6f024');
    depth.addColorStop(0.58, '#dbe6fa66');
    depth.addColorStop(1, '#f4efe6aa');
    oc.beginPath();
    oc.ellipse(0, 0, rx, ry, 0, -Math.PI, TAU * trace - Math.PI);
    oc.strokeStyle = depth;
    oc.lineWidth = 0.78;
    oc.globalAlpha = 0.14 + bright * 0.13;
    oc.stroke();
    for (let i = 0; i < (small ? 220 : low ? 180 : 380); i++) {
      const [p, v, k, m] = dust[i],
        ang = TAU * p + t * (small ? 0.042 : 0.014) * (0.8 + 0.2 * m);
      if ((ang / TAU + 0.5) % 1 > trace) continue;
      const spread = 1 + (v - 0.5) * (0.008 + k ** 4 * 0.05);
      const px = rx * cos(ang) * spread,
        py = ry * sin(ang) * spread;
      oc.globalAlpha = (0.18 + 0.22 * sin(ang)) * (0.15 + 0.55 * m);
      oc.fillStyle = i % 3 ? '#dce6f7' : '#fff0d6';
      oc.fillRect(px, py, 0.35 + k * 0.55, 0.35 + k * 0.55);
    }
    if (trace < 1) {
      oc.restore();
      return;
    }
    const a = -t * (small ? 0.34 : 0.12) + 1;
    for (let j = 0; j < 28; j++) {
      const u = j / 28;
      oc.globalAlpha = (1 - u) ** 2.4 * 0.52;
      const d = 0.7 + u * 2.1;
      oc.drawImage(motes, rx * cos(a + u * 0.24) - d, ry * sin(a + u * 0.24) - d, d * 2, d * 2);
    }
    oc.globalAlpha = 0.7;
    halo(oc, rx * cos(a), ry * sin(a), small ? 5 : 8, '255,238,205');
    oc.restore();
  }
  function sun(p, t, r, low, heat, earth) {
    const { x, y } = p;
    c.save();
    c.translate(x, y);
    // Keep ALL outer glow strictly OUTSIDE the solar limb (r * 0.99 -> outer)
    // so zero milky haze ever sits on top of or blurs the Sun's crisp granulation.
    c.globalCompositeOperation = 'lighter';
    const outer = r * 2.15;
    const glare = c.createRadialGradient(0, 0, r * 0.97, 0, 0, outer);
    glare.addColorStop(0, 'rgba(255,204,112,' + (0.48 + heat * 0.1).toFixed(3) + ')');
    glare.addColorStop(0.14, 'rgba(255,144,44,' + (0.22 + heat * 0.06).toFixed(3) + ')');
    glare.addColorStop(0.45, 'rgba(220,90,18,' + (0.06 + heat * 0.02).toFixed(3) + ')');
    glare.addColorStop(1, 'rgba(180,52,8,0)');
    c.fillStyle = glare;
    c.fillRect(-outer, -outer, outer * 2, outer * 2);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    if (!accelerated) c.drawImage(spheres[0](t, 0, 0, low), -r, -r, r * 2, r * 2);
    c.restore();
  }
  function body(i, p, bodies, t, hour, low, shine) {
    const { x, y, r } = p,
      tilt = i === 2 ? -0.36 + 0.045 * sin(t * 0.12) : 0.39;
    const angle = Math.atan2(bodies[0].y - y, bodies[0].x - x) - tilt;
    c.save();
    c.translate(x, y);
    c.rotate(tilt);
    c.globalCompositeOperation = 'lighter';
    if (i === 1) {
      // Sunlit-only Rayleigh atmospheric limb scatter (zero neon ring on night side).
      const lx = r * cos(angle),
        ly = r * sin(angle);
      const atmo = c.createRadialGradient(0.12 * lx, 0.12 * ly, r * 0.93, 0.06 * lx, 0.06 * ly, r * 1.11);
      atmo.addColorStop(0, 'rgba(180,224,255,0.42)');
      atmo.addColorStop(0.32, 'rgba(84,158,235,0.2)');
      atmo.addColorStop(0.68, 'rgba(28,82,168,0.05)');
      atmo.addColorStop(1, 'rgba(0,0,0,0)');
      c.save();
      // Clip loosely to sunlit hemisphere so dark side stays crisp black.
      c.beginPath();
      c.arc(0, 0, r * 1.14, angle - Math.PI * 0.62, angle + Math.PI * 0.62);
      c.lineTo(0, 0);
      c.closePath();
      c.clip();
      c.fillStyle = atmo;
      c.fillRect(-1.15 * r, -1.15 * r, 2.3 * r, 2.3 * r);
      c.restore();
    } else
      halo(
        c,
        0.55 * r * cos(angle),
        0.55 * r * sin(angle),
        1.28 * r,
        '235,212,175',
        0.14 + shine * 0.18
      );
    c.globalCompositeOperation = 'source-over';
    const radial = sqrt(1 - finoraLight ** 2),
      lx = cos(angle) * radial,
      ly = sin(angle) * radial;
    function band(front) {
      c.save();
      iceCtx.clearRect(0, 0, 800, 260);
      iceCtx.drawImage(rings[front], 0, 0);
      iceCtx.globalCompositeOperation = 'source-atop';
      iceCtx.drawImage(mask, 0, 0, 800, 260);
      iceCtx.globalCompositeOperation = 'source-over';
      c.drawImage(iceLayer, (-r * 400) / 165, (-r * 130) / 165, (r * 800) / 165, (r * 260) / 165);
      c.globalCompositeOperation = 'lighter';
      for (let j = 0; j < 72; j++) {
        const [a, v, k] = dust[j],
          d = 1.27 + v;
        const phase = a * TAU - (t * 0.48) / d ** 1.5;
        if (sin(phase) > 0 !== Boolean(front)) continue;
        const shadow = ringShadow(d * cos(phase), d * ringSlope * sin(phase), lx, ly);
        c.globalAlpha = trace * (0.14 + 0.32 * k) * (1 - 0.94 * shadow);
        c.fillStyle = '#efe4d0';
        c.fillRect(r * d * cos(phase), r * ringSlope * d * sin(phase), 0.75, 0.75);
      }
      c.restore();
    }
    if (i === 2 && !accelerated) {
      shadeRings(angle, lx, ly);
      band(0);
    }
    c.drawImage(spheres[i](t, angle, hour, low), -r, -r, r * 2, r * 2);
    // Whisper-soft grazing atmospheric sheen strictly on the sunlit side (no hard neon outline).
    if (i === 2) {
      const rim = c.createLinearGradient(0, 0, r * cos(angle), r * sin(angle));
      rim.addColorStop(0, 'rgba(255,250,240,0)');
      rim.addColorStop(1, 'rgba(244,230,204,0.26)');
      c.beginPath();
      c.arc(0, 0, r, angle - Math.PI / 2, angle + Math.PI / 2);
      c.strokeStyle = rim;
      c.lineWidth = 0.65 + shine * 0.5;
      c.stroke();
    }
    if (i === 2 && !accelerated) band(1);
    c.restore();
  }
  function silver(p, sun, phase) {
    const { x, y, r } = p;
    const angle = Math.atan2(sun.y - y, sun.x - x);
    if (phaseCache !== phase || Math.abs(moonAngle - angle) > 0.009) {
      // The date controls illuminated fraction. The projected Sun controls
      // the orientation, including the change from waxing to waning.
      const [lx, ly, lz] = lunarLight(angle, phase);
      moonAngle = angle;
      const image = moonCtx.createImageData(84, 84);
      for (let i = 0; i < 84 * 84; i++) {
        const a = ((i % 84) - 41.5) / 42,
          b = (Math.floor(i / 84) - 41.5) / 42,
          z = sqrt(1 - a * a - b * b);
        if (!Number.isFinite(z)) continue;
        const k =
          Math.floor((0.5 + Math.asin(b) / Math.PI) * maps.height) * maps.width +
          Math.floor((0.5 + Math.atan2(a, z) / TAU) * maps.width);
        const lit = Math.max(0, a * lx + b * ly + z * lz);
        const v = (maps.dust[k] + 24) * (0.045 + 1.08 * pow(lit, 0.72)) + 16 * (1 - z) ** 3 * lit;
        image.data.set([v * 0.98, v * 0.98, v * 1.0, 255], i * 4);
      }
      moonCtx.putImageData(image, 0, 0);
      phaseCache = phase;
    }
    halo(c, x, y, 1.55 * r, '206,216,232', 0.14);
    c.drawImage(moonImage, x - r, y - r, 2 * r, 2 * r);
  }
  function outerSky(t, model, pan, low) {
    const { outerX, outerY, tilt, u } = model;
    c.save();
    c.translate(w / 2, h / 2);
    c.rotate(tilt);
    for (let i = 0; i < (low ? 190 : 440); i++) {
      const [a, b, v, z] = dust[i + 750],
        f = 1.24 + (b + v - 1) * 0.085;
      const theta = a * TAU - t * (0.01 + 0.003 * z);
      const x = outerX * f * cos(theta) + pan.x * 16 * z,
        y = outerY * f * sin(theta) + pan.y * 12 * z;
      const d = 0.3 + z ** 4 * (0.9 + 0.25 * sin(theta));
      c.globalAlpha = trace * (0.07 + 0.15 * v);
      c.fillStyle = i % 3 ? '#cfc5ba' : '#b7cbe3';
      c.fillRect(x, y, d, d * 0.9);
    }
    c.restore();
    // An elliptical flyby. The tail follows the anti-solar direction even in portrait.
    const visit = Math.floor((t + 31) / 47),
      progress = ((t + 31) % 47) / 6.4;
    if (progress >= 1) return;
    const x = w * (visit % 2 ? 1.08 - 1.16 * progress : 1.16 * progress - 0.08);
    const y = h * (0.088 + 0.13 * Math.pow(progress - 0.55, 2) + 0.044 * sin(visit * 5));
    c.save();
    c.translate(x, y);
    c.rotate(Math.atan2(y - h / 2, x - w / 2));
    c.globalCompositeOperation = 'lighter';
    const fade = sin(Math.PI * progress) ** 0.6;
    const length = u * 0.165;
    // Overlapping radial wisps fade across the plume and along its length.
    for (let j = 0; j < 42; j++) {
      const f = j / 42,
        width = 1.4 + length * f * 0.085;
      c.globalAlpha = fade * 0.12 * (1 - f) ** 2;
      c.drawImage(vapor, f * length - length * 0.12, -width, length * 0.24, width * 2);
    }
    for (let j = 0; j < (low ? 36 : 90); j++) {
      const [a, b, k, v] = dust[j];
      const f = (a + t * (0.28 + 0.15 * k)) % 1;
      const spread = (b + v - 1) * (f * 0.14 + 0.012) * length;
      c.globalAlpha = fade * (1 - f) ** 2 * (0.28 + 0.6 * k);
      const size = 1.5 + 2 * k;
      c.drawImage(vapor, f * length - size / 2, spread - size / 2, size, size);
    }
    c.globalAlpha = fade;
    halo(c, 0, 0, u * 0.032, '120,192,255');
    disc(c, 0, 0, 1.7, '#ffffff');
    c.restore();
  }
  function paint(model, t, intro, low, hour, hover, pan, history) {
    const { bodies, ax, ay, tilt, u, moon, outerX, outerY } = model;
    const [s, e, m] = bodies;
    c.clearRect(0, 0, w, h);
    trace = ease((intro - 0.55) / 0.34);
    const span = Math.hypot(w, h) * 1.14;
    c.save();
    c.translate(w / 2 + pan.x * 14, h / 2 + (model.motion ? sin(t * 0.03) * u * 0.018 : 0));
    c.rotate(-0.36);
    c.globalAlpha = (0.08 + 0.1 * trace) * (low ? 0.6 : 1);
    c.drawImage(maps.nebula, -span / 2, -span / 4, span, span / 2);
    c.restore();
    const dt = clamp(t - lastSceneTime, 0, 0.12);
    for (let i = 0; i < 3; i++)
      focus[i] += ((hover === i ? 1 : 0) - focus[i]) * (model.motion ? 1 - Math.exp(-dt * 5) : 1);
    // A saturated software driver can take seconds per frame. Fall back
    // without a blank frame or a reload when the frame budget collapses.
    if (low && dt >= 0.11 && gpu && model.motion) {
      light.hidden = true;
      gpu = null;
    }
    accelerated = gpu && gpu(model, t, pan, history, low, focus, trace, q, w, h);
    c.save();
    c.globalCompositeOperation = 'lighter';
    if (!accelerated) {
      // Crisp, restrained starfield fallback (no oversized blurry dust puffs).
      for (let i = 1; i <= 2; i++) {
        const amount = history.activity[i];
        const rx = i === 1 ? ax : outerX,
          ry = i === 1 ? ay : outerY;
        c.save();
        c.translate(s.x, s.y);
        c.rotate(tilt);
        for (let j = 0; j < 48; j++) {
          const [a, b, k] = dust[500 + j];
          const life = (a + t * (0.035 + 0.04 * amount)) % 1,
            ang = model.phases[i - 1] + life * 0.42;
          c.globalAlpha = trace * (0.12 + amount * 0.36) * (1 - life) ** 2.2;
          c.drawImage(
            i === 1 ? vapor : motes,
            rx * cos(ang) - 1,
            ry * sin(ang) + (b - 0.5) * u * 0.016,
            2 + k * 0.8,
            2 + k * 0.8
          );
        }
        c.restore();
      }
      for (let i = 0; i < (low ? 140 : 280); i++) {
        const [a, b, f, k] = dust[i];
        const x = ((a + t * 0.00028 * f) % 1) * (w + 40) - 20 + f * pan.x * 16;
        const y = ((b + t * 0.00014 * f) % 1) * (h + 40) - 20 + f * pan.y * 12;
        c.globalAlpha = 0.14 + 0.38 * k ** 2 * (0.85 + 0.15 * sin(a * 11 + t * k));
        c.fillStyle = i % 5 === 0 ? '#ffdcb8' : i % 3 === 0 ? '#cfe2ff' : '#f4f7ff';
        const pxSize = 0.45 + k ** 3 * 0.9;
        c.fillRect(x, y, pxSize, pxSize);
      }
    }
    const ray = (t + 2) % 17;
    if (ray < 0.55) {
      const x = w * (0.84 - ray * 0.62),
        y = h * (0.075 + ray * 0.44);
      const g = c.createLinearGradient(x, y, x + w * 0.09, y - h * 0.062);
      g.addColorStop(0, 'rgba(244,248,255,0.75)');
      g.addColorStop(1, 'rgba(180,210,255,0)');
      c.globalAlpha = 0.48 * sin((ray * Math.PI) / 0.55);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + w * 0.09, y - h * 0.062);
      c.strokeStyle = g;
      c.lineWidth = 0.6;
      c.stroke();
    }
    c.restore();
    if (trace > 0) outerSky(t, model, pan, low);
    c.save();
    if (trace > 0) {
      // Draw orbit paths on a dedicated transparent layer so feathered gaps around
      // every planet, Moon, Saturn ring, satellite & label leave the nebula untouched!
      orbitCtx.setTransform(q, 0, 0, q, 0, 0);
      orbitCtx.clearRect(0, 0, w, h);
      track(orbitCtx, s.x, s.y, ax, ay, tilt, t, false, low, history.habit);
      track(orbitCtx, s.x, s.y, outerX, outerY, tilt, t, true, low, 0);
      orbitCtx.save();
      orbitCtx.globalCompositeOperation = 'destination-out';
      const eraseGap = (bx, by, rx, ry = rx, rot = 0, inner = 0.72) => {
        orbitCtx.save();
        orbitCtx.translate(bx, by);
        if (rot) orbitCtx.rotate(rot);
        orbitCtx.scale(rx, ry);
        const mask = orbitCtx.createRadialGradient(0, 0, inner, 0, 0, 1);
        mask.addColorStop(0, 'rgba(0,0,0,1)');
        mask.addColorStop(1, 'rgba(0,0,0,0)');
        orbitCtx.fillStyle = mask;
        orbitCtx.fillRect(-1, -1, 2, 2);
        orbitCtx.restore();
      };
      // Creatively frame Sun, Earth, Moon, Saturn (+ tilted rings), discovery planets & captions.
      eraseGap(s.x, s.y, s.r * 1.32);
      eraseGap(e.x, e.y, e.r * 1.48);
      eraseGap(moon.x, moon.y, Math.max(moon.r * 1.9, 14));
      eraseGap(m.x, m.y, m.r * 2.55, m.r * 1.24, -0.36 + 0.045 * sin(t * 0.12));
      if (Array.isArray(model.satellites)) {
        for (const pl of model.satellites) eraseGap(pl.x, pl.y, pl.r * 1.72);
      }
      for (const label of model.labels) {
        eraseGap(label.x, label.y, label.w * 0.72, 24, 0, 0.65);
      }
      orbitCtx.restore();
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.drawImage(orbitBuf, 0, 0, w, h);
      c.restore();
    }
    // Never pop #photosphere over the WebGL plasma Sun — keeps one rock-solid Sun color.
    detail(s.r, t, false);
    sun(s, t, s.r, low, Math.max(focus[0], history.habit), e);
    if (intro > .36 && !model.hideEarth) {
      c.globalAlpha = ease((intro - .36) / .28);
      body(1, e, bodies, t, hour, low, focus[1]);
    }
    if (intro > .58 && !model.hideEarth) {
      c.globalAlpha = ease((intro - .58) / .18);
      silver(moon, s, history.phase);
    }
    if (trace > 0) {
      c.globalAlpha = trace;
      body(2, m, bodies, t, hour, low, Math.max(focus[2], history.win * 0.36));
    }
    c.restore();
    c.save();
    lineFade = history.reveal
      ? 1
      : Math.max(0, lineFade - (t === lastSceneTime ? 1 : (t - lastSceneTime) * 1.4));
    lastSceneTime = t;
    let last;
    for (const id of history.points) {
      const [x, y] = dust[1700 + (id % 800)],
        px = w * (0.06 + 0.37 * x),
        py = h * (0.62 + 0.27 * y);
      c.globalAlpha = 0.33 + 0.67 * lineFade;
      if (last && lineFade) {
        c.globalAlpha = lineFade;
        c.beginPath();
        c.moveTo(...last);
        c.lineTo(px, py);
        c.strokeStyle = '#b8dfff43';
        c.lineWidth = 0.7;
        c.stroke();
      }
      halo(c, px, py, 10, '124,184,255');
      disc(c, px, py, 1.5, '#eafaff');
      last = [px, py];
    }
    c.restore();
    for (const b of model.labels) {
      const p = bodies[b.index],
        dx = b.x - p.x,
        dy = b.y - p.y,
        d = Math.hypot(dx, dy);
      const end = d - Math.min((b.w * 0.5) / Math.abs(dx / d), 16 / Math.abs(dy / d));
      const begin = p.r + 3;
      if (end <= begin) continue;
      c.save();
      c.translate(p.x, p.y);
      c.rotate(Math.atan2(dy, dx));
      c.strokeStyle = 'rgba(253,235,196,.5)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(begin, 0);
      c.lineTo(begin + (end - begin) * ease((intro - 0.7) / 0.23), 0);
      c.stroke();
      c.restore();
    }
  }
  let terrain, closeEarth, earthGlow;
  // Build the sunlit-only Rayleigh limb glow ONCE (eliminates per-frame canvas allocation freeze!).
  function makeEarthGlow(lightAngle) {
    const n = 512,
      half = n / 2,
      r = n * 0.455;
    const glowBuf = buffer(n);
    const gc = glowBuf.getContext('2d');
    gc.translate(half, half);
    const lx = r * cos(lightAngle),
      ly = r * sin(lightAngle);
    const air = gc.createRadialGradient(
      lx * 0.1,
      ly * 0.1,
      r * 0.94,
      lx * 0.04,
      ly * 0.04,
      r * 1.078
    );
    air.addColorStop(0, 'rgba(214,238,255,0.68)');
    air.addColorStop(0.26, 'rgba(116,184,246,0.38)');
    air.addColorStop(0.58, 'rgba(42,108,205,0.12)');
    air.addColorStop(1, 'rgba(0,0,0,0)');
    gc.fillStyle = air;
    gc.fillRect(-half, -half, n, n);
    // Soft angular mask so scatter fades smoothly across the terminator to pure black.
    const mask = gc.createLinearGradient(
      -cos(lightAngle) * r,
      -sin(lightAngle) * r,
      cos(lightAngle) * r * 0.7,
      sin(lightAngle) * r * 0.7
    );
    mask.addColorStop(0, 'rgba(0,0,0,0)');
    mask.addColorStop(0.45, 'rgba(0,0,0,0)');
    mask.addColorStop(0.85, 'rgba(0,0,0,1)');
    mask.addColorStop(1, 'rgba(0,0,0,1)');
    gc.globalCompositeOperation = 'destination-in';
    gc.fillStyle = mask;
    gc.fillRect(-half, -half, n, n);
    return glowBuf;
  }
  // Butter-smooth orthographic Earth pass matching #scene's exact sunlit angle,
  // tilt & rotation so zooming out of hero Earth reveals the SAME planet!
  function weather(ctx, x, y, r, seconds, low, lightAngle = -0.68, tilt = 0.39, hour = 7.55) {
    // Reuse already-decoded maps (no 25MB 2048x1024 getImageData hitch!) and crisp fast resolution.
    closeEarth ??= sphere(low ? 288 : 384, 1, maps);
    if (!earthGlow || Math.abs((weather._la ?? -99) - lightAngle) > 0.08) {
      earthGlow = makeEarthGlow(lightAngle);
      weather._la = lightAngle;
    }
    const planet = closeEarth(seconds, lightAngle, hour, low);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    const glowDraw = (r / 0.455) * 1.0;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(earthGlow, -glowDraw / 2, -glowDraw / 2, glowDraw, glowDraw);
    ctx.restore();
    ctx.drawImage(planet, -r, -r, r * 2, r * 2);
    ctx.restore();
  }
  return {
    size, paint, weather,
    earthshine: () => terrain ??= lunarCloseup(maps),
    releaseOpening() {
      terrain = closeEarth = earthGlow = null;
      detail(0, 0, false);
    }
  };
}
