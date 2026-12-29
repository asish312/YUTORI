const TAU = Math.PI * 2,
  { sin, cos, pow, sqrt } = Math;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
function random(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
function buffer(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
function disc(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}
function halo(c, x, y, r, color, amount = 1) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  for (const [p, v] of [
    [0, 1],
    [0.18, 0.54],
    [0.45, 0.17],
    [0.72, 0.04],
    [1, 0]
  ])
    g.addColorStop(p, 'rgba(' + color + ',' + amount * v + ')');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function skyArt(canvas, w, h, q, art) {
  const c = canvas.getContext('2d', { willReadFrequently: true }),
    rand = random(6721);
  canvas.width = w * q;
  canvas.height = h * q;
  c.setTransform(q, 0, 0, q, 0, 0);
  c.fillStyle = '#02050d';
  c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = 'lighter';
  const u = Math.min(w, h);
  // Subtle unified obsidian-twilight depth matching deep space & YUTORI Today seamlessly.
  halo(c, w * 0.5, h * 0.48, Math.hypot(w, h) * 0.56, '62,102,164', 0.085);
  c.save();
  c.translate(w * 0.44, h * 0.51);
  c.rotate(-0.36);
  const cover = Math.max(w * 1.3, h * 1.72);
  c.globalAlpha = 0.77;
  if (art.milkyway) c.drawImage(art.milkyway, -cover / 2, -cover * 0.25, cover, cover * 0.5);
  c.globalAlpha = 0.34;
  if (art.orion) c.drawImage(art.orion, -cover * 0.54, -cover * 0.34, cover, cover * 0.758);
  c.restore();
  // Deepen the midtones cleanly into the unified obsidian-midnight palette.
  const pixels = c.getImageData(0, 0, canvas.width, canvas.height),
    d = pixels.data;
  for (let i = 0; i < d.length; i += 4) {
    const g = Math.min(1.18, 0.08 + (d[i] + d[i + 1] + d[i + 2]) / 460);
    d[i] = Math.max(2, (d[i] - 11) * g * 0.56);
    d[i + 1] = Math.max(5, (d[i + 1] - 10) * g * 0.58);
    d[i + 2] = Math.max(13, (d[i + 2] - 8) * g * 0.68);
  }
  c.putImageData(pixels, 0, 0);
  c.save();
  c.translate(w * 0.5, h * 0.49);
  c.rotate(-0.32);
  // Subtle star-cloud depth along the galactic plane without cartoon color blobs.
  for (let j = 0; j < 75; j++) {
    const x = (rand() - 0.5) * (w + h * 0.45),
      y = u * ((rand() + rand() - 1) * 0.2 + 0.08 * sin((x / u) * 5));
    halo(
      c,
      x,
      y,
      u * (0.04 + rand() * 0.16),
      j % 4 ? '145,168,215' : '225,190,152',
      0.004 + rand() * 0.011
    );
  }
  c.restore();
  // Crisp pinpoint background stars with realistic blackbody temperatures (no cross spikes).
  for (let i = 0; i < Math.min(11000, w * h * 0.009); i++) {
    const x = w * rand(),
      y = h * rand(),
      v = rand() ** 9;
    c.globalAlpha = 0.12 + rand() ** 2.4 * 0.72;
    c.fillStyle = i % 7 === 0 ? '#ffd8b2' : i % 5 === 0 ? '#c8deff' : '#f4f7ff';
    const sz = 0.35 + v * 1.1;
    c.fillRect(x, y, sz, sz);
  }
  c.globalAlpha = 1;
}
function surfaceMaps(art) {
  const image = art.earth;
  const rand = random(717),
    grid = Float32Array.from({ length: 65536 }, rand);
  function noise(x, y) {
    const ix = Math.floor(x),
      iy = Math.floor(y),
      a = ease(x - ix),
      b = ease(y - iy);
    const p = (ix & 255) + ((iy & 255) << 8),
      r = ((ix + 1) & 255) + ((iy & 255) << 8);
    return (
      (grid[p] * (1 - a) + grid[r] * a) * (1 - b) +
      (grid[(p + 256) & 65535] * (1 - a) + grid[(r + 256) & 65535] * a) * b
    );
  }
  const width = 768,
    height = 384,
    buf = buffer(width, height),
    ctx = buf.getContext('2d', { willReadFrequently: true });
  if (image) ctx.drawImage(image, 0, 0, width, height);
  const earth = ctx.getImageData(0, 0, width, height).data;
  const hot = new Uint8Array(width * height),
    dust = hot.slice(),
    cloud = hot.slice(),
    city = hot.slice();
  // Four decoded maps replace every sample below. Only synthesize missing surfaces.
  if (!image || !art.sun || !art.clouds || !art.moon || !art.night) {
    for (let i = 0; i < hot.length; i++) {
      const x = i % width,
        y = Math.floor(i / width),
        aa = noise(x * 0.017, y * 0.017),
        bb = noise(x * 0.047, y * 0.047);
      const u = x + aa * 39 + bb * 7,
        v = y + noise(y * 0.019, x * 0.014) * 34 + bb * 7;
      const f = noise(u * 0.09, v * 0.09),
        g = noise(u * 0.26, v * 0.26),
        k = rand();
      hot[i] = 255 * clamp(0.16 * aa + 0.16 * bb + 0.34 * f + 0.26 * g + 0.18 * k);
      cloud[i] = 255 * ease((aa * 0.4 + f * 0.28 + bb * 0.22 + g * 0.1 - 0.48) * 3.9);
      dust[i] = clamp(aa * 0.42 + bb * 0.18 + f * 0.24 + g * 0.06 + k * 0.17) * 255;
      if (!image) {
        const land = aa * 0.6 + bb * 0.4 > 0.58;
        earth[i * 4] = land ? 64 : 12;
        earth[i * 4 + 1] = land ? 110 : 64;
        earth[i * 4 + 2] = land ? 55 : 130;
      }
      if (earth[i * 4 + 1] > earth[i * 4 + 2] && bb > 0.47 && k > 0.78) city[i] = k * 230;
    }
  }
  if (!art.moon) {
    // Shaded crater rims in a cylindrical relief map.
    for (let i = 0; i < 940; i++) {
      const x = (rand() * width) | 0,
        y = (rand() * height) | 0,
        r = 1 + rand() ** 5 * 15;
      for (let j = -Math.ceil(r); j <= r; j++)
        for (let k = -Math.ceil(r); k <= r; k++) {
          const d = Math.hypot(j, k) / r,
            p = (y + j) * width + ((x + k + width) % width);
          if (d < 1 && p >= 0 && p < dust.length)
            dust[p] = clamp(
              dust[p] + (d > 0.84 ? 28 : -20) + ((j + k) / r) * (d > 0.84 ? 30 : -26),
              0,
              255
            );
        }
    }
  }
  for (const [name, dst, channel, gain] of [
    ['clouds', cloud, 0, 1.2],
    ['moon', dust, 0, 1.04],
    ['night', city, 0, 1.85],
    ['sun', hot, 1, 0.96]
  ]) {
    if (!art[name]) continue;
    ctx.drawImage(art[name], 0, 0, width, height);
    const source = ctx.getImageData(0, 0, width, height).data;
    for (let i = 0; i < dst.length; i++) dst[i] = clamp(source[4 * i + channel] * gain, 0, 255);
  }
  // Prepare soft, wind-swept latitude bands once, independent of the Moon's relief.
  let gas;
  if (art.saturn) {
    ctx.drawImage(art.saturn, 0, 0, width, height);
    gas = ctx.getImageData(0, 0, width, height).data;
  }
  const air = new Uint8ClampedArray(width * height * 3);
  for (let i = 0; i < width * height; i++) {
    const y = Math.floor(i / width),
      x = i % width;
    const warp =
      2.6 * (noise(x * 0.018, y * 0.09) - 0.5) + 1.15 * (noise(x * 0.041, y * 0.29) - 0.5);
    const v = y + warp;
    const flow =
      1 + 0.029 * sin(v * 0.43) + 0.017 * sin(v * 1.08) + 0.04 * (noise(x * 0.034, y * 0.5) - 0.5);
    const src = (clamp(Math.round(v), 0, height - 1) * width + x) * 4;
    const tone = (gas ? gas[src + 1] : 191) - 192;
    // Realistic Cassini pale champagne / ivory / ochre Saturn bands.
    air[i * 3] = (206 + tone * 0.92) * flow;
    air[i * 3 + 1] = (186 + tone * 0.96) * flow;
    air[i * 3 + 2] = (146 + tone * 0.85) * flow;
  }
  return {
    earth,
    hot,
    dust,
    cloud,
    city,
    air,
    width,
    height,
    noise,
    nebula: nebulaMap(noise),
    // Dedicated full-resolution RGB sun map for razor-sharp Canvas rendering.
    sunHD: art.sun
      ? (() => {
          const sw = Math.min(1024, art.sun.naturalWidth || 768);
          const sh = Math.min(512, art.sun.naturalHeight || 384);
          const sb = buffer(sw, sh);
          const sctx = sb.getContext('2d', { willReadFrequently: true });
          sctx.drawImage(art.sun, 0, 0, sw, sh);
          return { w: sw, h: sh, data: sctx.getImageData(0, 0, sw, sh).data };
        })()
      : null
  };
}

// Integrate three layers of turbulent dust once, sharing the surface noise grid.
// The renderer only moves the cached texture, including on the Canvas fallback.
function nebulaMap(noise) {
  const plate = buffer(320, 160);
  const ctx = plate.getContext('2d');
  const image = ctx.createImageData(plate.width, plate.height);
  function fbm(x, y) {
    let sum = 0, gain = 0.52;
    for (let i = 0; i < 5; i++) {
      sum += gain * noise(x, y);
      [x, y] = [1.65 * x - 1.21 * y + 5, 1.21 * x + 1.65 * y + 13];
      gain *= 0.5;
    }
    return sum;
  }
  for (let y = 0; y < plate.height; y++) {
    for (let x = 0; x < plate.width; x++) {
      const u = x / plate.width, v = y / plate.height;
      const bend = fbm(u * 5, v * 3);
      const axis = v - 0.5 + (bend - 0.5) * 0.42;
      const edge = ease(5 * Math.min(u, v, 1 - u, 1 - v));
      let intensity = 0;
      for (let z = 0; z < 3; z++) {
        const n = fbm(u * 11 + z * 2.7, v * 7 + bend * 2 + z * 0.35);
        const depth = Math.exp(-((axis * 5 + (z - 1) * 0.43) ** 2));
        intensity += (1 - intensity) * depth * ease((n - 0.35) * 2.2);
      }
      const i = (y * plate.width + x) * 4;
      image.data[i] = 27 + 50 * bend;
      image.data[i + 1] = 52 + 38 * (1 - bend);
      image.data[i + 2] = 138;
      image.data[i + 3] = 135 * edge * intensity ** 1.7;
    }
  }
  ctx.putImageData(image, 0, 0);
  return plate;
}
function lunarLight(angle, phase) {
  const radial = Math.abs(sin(phase));
  return [cos(angle) * radial, sin(angle) * radial, -cos(phase)];
}
function nightLights(city, d, clouds) {
  // Suppress the dark ocean floor in the night map. Bring city clusters
  // through the twilight gradually, with no emission on the sunlit side.
  return 190 * sqrt(clamp((city - 23) / 215)) * ease(-d * 4.2) * (1 - clouds * 0.52);
}
// Render at the final projected diameter instead of magnifying the scene's
// low-power framebuffer. Work in strips so input remains responsive on phones.
function solarDetail(layer, maps) {
  const ctx = layer.getContext('2d');
  const { width, height, hot, noise } = maps;
  let row = 0, pixels, size = 0;
  function sample(u, v) {
    const ix = Math.floor(u), iy = Math.floor(v);
    const a = u - ix, b = v - iy;
    const i = iy * width + ix;
    return (hot[i] * (1-a) + hot[i+1] * a) * (1-b) +
      (hot[i+width] * (1-a) + hot[i+width+1] * a) * b;
  }
  function paintRow(y) {
    const py = (2*y + 1) / size - 1;
    const lat = Math.asin(py);
    const v = (.5 + lat / Math.PI) * (height-2);
    const data = pixels.data;
    for (let x = 0; x < size; x++) {
      const px = (2*x + 1) / size - 1;
      const z = sqrt(1 - px*px - py*py);
      if (!Number.isFinite(z)) continue;
      const lon = Math.atan2(px, z);
      const u = (.5 + lon / TAU) * width;
      // Warp fine granulation along curved bands of hotter gas. Keep the
      // brightest regions textured, with less light at the oblique limb.
      const flow = noise(lon*13, lat*13) - .5;
      const a = lon*110 + flow*8, b = lat*110 + (noise(lon*9+37, lat*12)-.5)*6;
      const cells = noise(a,b) - .5;
      const grain = noise(a*3.7 + cells, b*3.7 + flow) - .5;
      const strand = noise(a*.39 + cells, b*1.7 + flow*3) - .5;
      const flux = sample(u + flow*6 + cells, clamp(v + strand*2, 0, height-2));
      const heat = clamp((flux - 60) / 245 + cells * 0.26 + grain * 0.38 + strand * 0.27);
      const limb = 0.68 + 0.32 * pow(z, 0.6);
      const rim = (1 - z) ** 5;
      const i = (y * size + x) * 4;
      // Rich authentic golden-amber-orange Sun matching sun.webp.
      data[i] = (206 + 88 * heat) * limb + 85 * rim;
      data[i + 1] = (52 + 194 * heat ** 1.15) * limb + 95 * rim;
      data[i + 2] = (6 + 118 * heat ** 2.8) * limb + 46 * rim;
      data[i + 3] = Math.min(255, z * z * size * 75);
    }
  }
  return (radius, time, active) => {
    if (!active) {
      if (size) {
        layer.width = layer.height = size = row = 0;
        pixels = null;
        layer.hidden = true;
      }
      return;
    }
    // 3.625x is the maximum camera scale. Cap the isolated disc, not the whole screen.
    const target = Math.ceil(clamp(radius * 2 * 3.625 * 1.09 * (devicePixelRatio || 1), 384, 1280));
    if (!size || target > size * 1.15) {
      layer.hidden = true;
      layer.width = layer.height = size = target;
      pixels = ctx.createImageData(size, size);
      row = 0;
    }
    if (pixels) {
      const end = performance.now() + 3;
      do {
        for (let i = 0; i < 8 && row < size; i++) paintRow(row++);
      } while (row < size && performance.now() < end);
      if (row < size) return;
      ctx.putImageData(pixels, 0, 0);
      pixels = null;
      layer.hidden = false;
    }
    layer.style.width = layer.style.height = radius*2 + 'px';
    layer.style.transform = 'translate(-50%,-50%) rotate(' + time*.005 + 'rad)';
  };
}

// Read the original Earth imagery only for the large view. Economy mode
// reuses the map buffers. No location or weather request leaves the browser.
function flybyMaps(art, fallback) {
  if (!art.earth || !art.clouds || !art.night) return fallback;
  const width = art.earth.naturalWidth, height = art.earth.naturalHeight;
  const ctx = buffer(width,height).getContext('2d',{willReadFrequently:true});
  function pixels(image) {
    ctx.drawImage(image,0,0,width,height);
    return ctx.getImageData(0,0,width,height).data;
  }
  function channel(image, exposure) {
    const rgba = pixels(image), samples = new Uint8ClampedArray(width*height);
    for(let i=0;i<samples.length;i++) samples[i]=rgba[i*4]*exposure;
    return samples;
  }
  return {width,height,earth:pixels(art.earth),cloud:channel(art.clouds,1.2),city:channel(art.night,1.85)};
}

// Precomputed exact lookup tables eliminate expensive per-pixel Math.pow() calls during 60fps Earth rotation.
const litLut = Float32Array.from({ length: 256 }, (_, i) => pow(i / 255, 0.85));
const sunLut = Float32Array.from({ length: 256 }, (_, i) => pow(i / 255, 1.45));
const cloudLut = Float32Array.from({ length: 256 }, (_, i) => clamp(pow(i / 255, 1.12) * 0.92));

// Project rotating spherical maps through cached surface normals.
function sphere(size, kind, maps) {
  const buf = buffer(size),
    ctx = buf.getContext('2d'),
    pixels = ctx.createImageData(size, size);
  const out = pixels.data,
    { width: W, height: H, earth, hot, dust, cloud, city, sunHD } = maps;
  const data = new Float32Array(size * size * 7);
  // Precompute static per-pixel atmospheric curves once (zero per-frame Math.pow on Earth).
  const earthHaze = kind === 1 ? new Float32Array(size * size) : null;
  const earthLimb = kind === 1 ? new Float32Array(size * size) : null;
  // Use separate wind speeds for low cloud and cirrus. A few surface
  // samples per latitude are shared across every visible longitude.
  const wind = kind === 1 ? new Float32Array(H) : null;
  let count = 0,
    pixIdx = 0,
    stamp = -100,
    lastAngle = -100;
  for (let i = 0; i < size * size; i++) {
    const x = (((i % size) + 0.5) * 2) / size - 1,
      y = ((Math.floor(i / size) + 0.5) * 2) / size - 1;
    const z = sqrt(1 - x * x - y * y);
    if (!Number.isFinite(z)) continue;
    const latitude = kind === 2 ? y * 0.9585 - z * 0.285 : y;
    const row = Math.min(
      H - 1,
      Math.floor((0.5 + Math.asin(clamp(latitude, -1, 1)) / Math.PI) * H)
    );
    data.set(
      [i * 4, x, y, z, Math.floor((0.5 + Math.atan2(x, z) / TAU) * W), row * W, (1 - z) ** 3],
      count
    );
    if (earthHaze) {
      const omz = 1 - z;
      earthHaze[pixIdx] = pow(omz, 1.85) * 0.42;
      earthLimb[pixIdx] = pow(omz, 4.2);
      pixIdx++;
    }
    count += 7;
    out[4 * i + 3] = Math.min(255, z * z * size * 70);
  }
  return function paint(t, angle, hour, low) {
    if (t >= stamp && t - stamp < (low ? 0.032 : 0.015) && Math.abs(angle - lastAngle) < 0.02) return buf;
    stamp = t;
    lastAngle = angle;
    const daylight = kind === 1 ? -0.81 * cos((hour * TAU) / 24) : finoraLight;
    const radial = sqrt(1 - daylight * daylight),
      lx = cos(angle) * radial,
      ly = sin(angle) * radial;
    const rawOffset = ((t * [0.013, 0.021, 0.016][kind] + [0, 0.76, 0.3][kind]) * W) % W;
    const offset = Math.floor(rawOffset);
    const subU = rawOffset - offset;
    const invSubU = 1 - subU;
    const halfScale = 1 / sqrt(2 + 2 * daylight);
    if (wind) {
      for (let row=0;row<H;row++) {
        const lat = Math.PI*(row/H-.5);
        wind[row] = (t*(3.6-1.9*cos(6*lat))+2*sin(12*lat+t*.22)) * W / 768 % W;
      }
    }
    const plasma = Math.floor(t * 7);
    for (let j = 0, pi = 0; j < count; j += 7, pi++) {
      const p = data[j],
        x = data[j + 1],
        y = data[j + 2],
        z = data[j + 3],
        u = (data[j + 4] + offset) % W,
        v = data[j + 5],
        rim = data[j + 6];
      const at = v + u;
      if (kind === 0) {
        if (sunHD) {
          // Sample full-resolution sun.webp directly with bilinear interpolation for crisp granulation.
          const fx = (0.5 + Math.atan2(x, z) / TAU + t * 0.008) * sunHD.w;
          const fy = clamp(0.5 + Math.asin(clamp(y, -1, 1)) / Math.PI, 0, 0.999) * (sunHD.h - 1);
          const ix = ((Math.floor(fx) % sunHD.w) + sunHD.w) % sunHD.w;
          const ix1 = (ix + 1) % sunHD.w;
          const iy = Math.floor(fy);
          const iy1 = Math.min(sunHD.h - 1, iy + 1);
          const tx = fx - Math.floor(fx);
          const ty = fy - iy;
          const i00 = (iy * sunHD.w + ix) * 4;
          const i10 = (iy * sunHD.w + ix1) * 4;
          const i01 = (iy1 * sunHD.w + ix) * 4;
          const i11 = (iy1 * sunHD.w + ix1) * 4;
          const sd = sunHD.data;
          const limb = 0.68 + 0.32 * pow(z, 0.56);
          for (let ch = 0; ch < 3; ch++) {
            const top = sd[i00 + ch] * (1 - tx) + sd[i10 + ch] * tx;
            const bot = sd[i01 + ch] * (1 - tx) + sd[i11 + ch] * tx;
            const val = top * (1 - ty) + bot * ty;
            const boosted = ch === 0 ? val * 1.12 : ch === 1 ? val * 1.04 : val * 0.96;
            out[p + ch] = clamp(boosted * limb, 0, 255);
          }
        } else {
          const f = hot[at] * 0.7 + hot[((v * 3) % (W * H)) + ((u * 3 + plasma) % W)] * 0.3;
          const s = clamp((f - 70) / 144),
            flame = s * s;
          const limb = 0.68 + 0.32 * pow(z, 0.56);
          out[p] = (198 + 57 * s) * limb;
          out[p + 1] = (52 + 168 * s) * limb;
          out[p + 2] = (6 + 114 * flame) * limb;
        }
        continue;
      }
      const d = x * lx + y * ly + z * daylight;
      const lit =
        kind === 1
          ? d > 0
            ? 0.008 + 1.1 * litLut[d >= 1 ? 255 : (d * 255) | 0]
            : 0.008
          : 0.032 + 0.98 * pow(Math.max(d, 0), 0.76);
      if (kind === 1) {
        // Sub-pixel horizontal interpolation eliminates 1-texel stepping jitter on smooth Earth rotation!
        const u1 = u + 1 === W ? 0 : u + 1;
        const k = at * 4;
        const k1 = (v + u1) * 4;
        const shift = wind[v / W];
        let windU = u + subU + shift;
        if (windU >= W) windU -= W;
        else if (windU < 0) windU += W;
        const column = windU | 0,
          mix = windU - column;
        const nextCol = column + 1 === W ? 0 : column + 1;
        const cumulus =
          (cloud[v + column] * (1 - mix) + cloud[v + nextCol] * mix) * (1 / 255);
        const shadow = cloud[v + (column >= 2 ? column - 2 : column + W - 2)] * (1 / 255);
        // Gossamer feathered orbital clouds (no muddy doubled-ghost smudge).
        const c = cloudLut[cumulus >= 1 ? 255 : (cumulus * 255) | 0];
        const f = lit * (1 - 0.84 * c) * (1 - 0.14 * shadow);
        let a = 0;
        if (d < 0) {
          const citySample = city[at] * invSubU + city[v + u1] * subU;
          if (citySample > 23) a = nightLights(citySample, d, c);
        }
        const sunSide = ease((d + 0.04) * 2.2);
        const sr = earth[k] * invSubU + earth[k1] * subU,
          sg = earth[k + 1] * invSubU + earth[k1 + 1] * subU,
          sb = earth[k + 2] * invSubU + earth[k1 + 2] * subU;
        const ocean = sb > sg + 2;
        const luma = sr * 0.299 + sg * 0.587 + sb * 0.114;
        const br = ocean ? sr * 0.7 + 10 : sr + (luma - sr) * 0.28;
        const bg = ocean ? sg * 0.85 + 24 : sg + (luma - sg) * 0.28;
        const bb = ocean ? sb * 0.92 + 44 : sb + (luma - sb) * 0.28;
        // Precomputed static atmospheric scatter curves (zero Math.pow per pixel).
        const haze = earthHaze[pi] * sunSide;
        const limbScatter = earthLimb[pi] * sunLut[sunSide >= 1 ? 255 : (sunSide * 255) | 0];
        // Fast ocean specular glint — only computed inside the narrow bright reflection lobe.
        let glint = 0;
        if (ocean && d > 0 && c < 0.99) {
          const spec = (d + z) * halfScale;
          if (spec > 0.78) {
            const s2 = spec * spec, s4 = s2 * s2, s8 = s4 * s4, s16 = s8 * s8;
            glint = 78 * (1 - c) * s16 * s16 * s2;
          }
        }
        const cloudLit = lit * (0.94 + 0.06 * z);
        const landR = br * f + c * 246 * cloudLit + glint * 0.98;
        const landG = bg * f + c * 247 * cloudLit + glint * 0.97;
        const landB = bb * f + c * 250 * cloudLit + glint * 0.93;
        const invHaze = 1 - haze;
        out[p] = landR * invHaze + 148 * haze * sunSide + limbScatter * 145 + a;
        out[p + 1] = landG * invHaze + 188 * haze * sunSide + limbScatter * 204 + a * 0.7;
        out[p + 2] = landB * invHaze + 226 * haze * sunSide + limbScatter * 255 + a * 0.28;
      } else {
        const shade = d > 0 ? cloudShadow(x, y, z, lx, ly) : 0;
        const light = 0.032 + 0.96 * pow(Math.max(0, d), 0.76) * (1 - shade);
        const k = at * 3,
          edge = rim * ease(d * 2.2);
        out[p] = maps.air[k] * light + edge * 48;
        out[p + 1] = maps.air[k + 1] * light + edge * 46;
        out[p + 2] = maps.air[k + 2] * light + edge * 40;
      }
    }
    ctx.putImageData(pixels, 0, 0);
    return buf;
  };
}
// Project a ray from the inclined ring plane toward the same light as the
// sphere. A soft penumbra joins the geometric shadow to the dim outer ice.
const ringSlope = 0.285,
  ringDepth = sqrt(1 - ringSlope ** 2),
  finoraLight = 0.42;
// Intersect a ray from the visible cloud deck with the actual ice plane.
function cloudShadow(x, y, z, lx, ly) {
  const slope = ringDepth * ly - ringSlope * finoraLight;
  if (Math.abs(slope) < 0.0001) return 0;
  const k = (ringSlope * z - ringDepth * y) / slope;
  if (k <= 0 || k > 3) return 0;
  const r = sqrt((x + k * lx) ** 2 + ((y + k * ly) / ringSlope) ** 2);
  if (r < 1.18 || r > 2.28) return 0;
  const gap = ease((r - 1.89) / 0.022) * ease((1.98 - r) / 0.022);
  return (
    (0.36 + 0.05 * sin(112 * r)) * ease((r - 1.18) * 10) * ease((2.28 - r) * 7) * (1 - gap * 0.83)
  );
}
function ringShadow(x, y, lx, ly) {
  const z = (y * ringDepth) / ringSlope;
  const projected = x * lx + y * ly;
  const along = Math.min(0, projected + z * finoraLight);
  const distance2 = x * x + y * y + z * z - along * along;
  return ease(-projected * 3) * (0.32 + 0.68 * ease((1.24 - distance2) / 0.5));
}
function ice(front) {
  const buf = buffer(800, 260),
    c = buf.getContext('2d'),
    rand = random(2409);
  c.translate(400, 130);
  c.scale(165, 165);
  const begin = front ? 0 : Math.PI;
  for (let j = 0; j < 290; j++) {
    const r = 1.18 + j * 0.00375;
    const gap = (j > 192 && j < 207) || (j > 240 && j < 245) || (j > 52 && j < 57);
    const bright =
      (gap ? 0.025 : 0.28 + 0.36 * rand() + 0.1 * sin(j * 0.31)) *
      (j < 36 ? 0.34 : j > 207 ? 0.52 : 1);
    c.globalAlpha = bright;
    // Realistic Cassini pale champagne / ivory / taupe ice bands.
    c.strokeStyle = j % 4 ? '#e6dbc7' : '#bcae96';
    c.lineWidth = 0.006;
    c.beginPath();
    c.ellipse(0, 0, r, ringSlope * r, 0, begin, begin + Math.PI);
    c.stroke();
  }
  for (let j = 0; j < 2400; j++) {
    const a = begin + rand() * Math.PI,
      r = 1.24 + rand() * 1.04;
    c.globalAlpha = rand() * 0.45;
    c.fillStyle = '#f2ece0';
    c.fillRect(r * cos(a), r * ringSlope * sin(a), 0.006, 0.006);
  }
  return buf;
}
