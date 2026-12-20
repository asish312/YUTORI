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
  c.fillStyle = '#000106';
  c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = 'lighter';
  const u = Math.min(w, h);
  c.save();
  c.translate(w * 0.44, h * 0.51);
  c.rotate(-0.36);
  const cover = Math.max(w * 1.3, h * 1.72);
  c.globalAlpha = 0.65;
  if (art.milkyway) c.drawImage(art.milkyway, -cover / 2, -cover * 0.25, cover, cover * 0.5);
  c.globalAlpha = 0.34;
  if (art.orion) c.drawImage(art.orion, -cover * 0.54, -cover * 0.34, cover, cover * 0.758);
  c.restore();
  // Darken the midtones once so local highlights stay distinct.
  const pixels = c.getImageData(0, 0, canvas.width, canvas.height),
    d = pixels.data;
  for (let i = 0; i < d.length; i += 4) {
    const g = Math.min(1.22, 0.12 + (d[i] + d[i + 1] + d[i + 2]) / 430);
    d[i] = Math.max(0, d[i] - 10) * g * 0.55;
    d[i + 1] = Math.max(0, d[i + 1] - 9) * g * 0.55;
    d[i + 2] = Math.max(0, d[i + 2] - 10) * g * 0.69 + 1;
  }
  c.putImageData(pixels, 0, 0);
  c.save();
  c.translate(w * 0.5, h * 0.49);
  c.rotate(-0.32);
  // Star clouds and breaks in the dust lane, baked once per viewport.
  for (let j = 0; j < 190; j++) {
    const x = (rand() - 0.5) * (w + h * 0.45),
      y = u * ((rand() + rand() - 1) * 0.23 + 0.09 * sin((x / u) * 5));
    halo(
      c,
      x,
      y,
      u * (0.05 + rand() * 0.22),
      j % 4 ? '68,108,192' : '250,143,95',
      0.008 + rand() * 0.038
    );
  }
  c.restore();
  for (let i = 0; i < Math.min(14000, w * h * 0.012); i++) {
    const x = w * rand(),
      y = h * rand(),
      v = rand() ** 7;
    c.globalAlpha = 0.18 + rand() * 0.62;
    c.fillStyle = i % 5 ? '#b4ccf9' : '#ffe7c7';
    c.fillRect(x, y, 0.38 + v, 0.38 + v);
    if (i % 127 === 0) {
      halo(c, x, y, 4 + 10 * v, '130,189,255', 0.64);
      c.fillRect(x - 4, y, 9, 0.55);
      c.fillRect(x, y - 4, 0.55, 9);
    }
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
    air[i * 3] = (194 + tone * 1.05) * flow;
    air[i * 3 + 1] = (149 + tone * 1.28) * flow;
    air[i * 3 + 2] = (92 + tone * 1.11) * flow;
  }
  return { earth, hot, dust, cloud, city, air, width, height, nebula: nebulaMap(noise) };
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
// Project rotating spherical maps through cached surface normals.
function sphere(size, kind, maps) {
  const buf = buffer(size),
    ctx = buf.getContext('2d'),
    pixels = ctx.createImageData(size, size);
  const out = pixels.data,
    { width: W, height: H, earth, hot, dust, cloud, city } = maps;
  const data = new Float32Array(size * size * 7);
  let count = 0,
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
    count += 7;
    out[4 * i + 3] = Math.min(255, z * z * size * 70);
  }
  return function paint(t, angle, hour, low) {
    if (t - stamp < (low ? 0.092 : 0.049) && Math.abs(angle - lastAngle) < 0.05) return buf;
    stamp = t;
    lastAngle = angle;
    const daylight = kind === 1 ? -0.81 * cos((hour * TAU) / 24) : finoraLight;
    const radial = sqrt(1 - daylight * daylight),
      lx = cos(angle) * radial,
      ly = sin(angle) * radial;
    const offset = Math.floor((t * [0.013, 0.021, 0.016][kind] + [0, 0.76, 0.3][kind]) * W);
    const halfScale = 1 / sqrt(2 + 2 * daylight);
    const clouds = Math.floor(t * 5.3),
      plasma = Math.floor(t * 7);
    for (let j = 0; j < count; j += 7) {
      const p = data[j],
        x = data[j + 1],
        y = data[j + 2],
        z = data[j + 3],
        u = (data[j + 4] + offset) % W,
        v = data[j + 5],
        rim = data[j + 6];
      const at = v + u;
      if (kind === 0) {
        const f = hot[at] * 0.7 + hot[((v * 3) % (W * H)) + ((u * 3 + plasma) % W)] * 0.3;
        const s = clamp((f - 70) / 144),
          flame = s * s;
        out[p] = 198 + 56 * s + rim * 14;
        out[p + 1] = 50 + 166 * s + rim * 84;
        out[p + 2] = 6 + 109 * flame + rim * 84;
        continue;
      }
      const d = x * lx + y * ly + z * daylight;
      const lit = 0.068 + 1.13 * sqrt(Math.max(d, 0));
      if (kind === 1) {
        const k = at * 4,
          c = cloud[v + ((u + clouds) % W)] / 255,
          f = lit * (1 - c * 0.77);
        const a = nightLights(city[at], d, c);
        const edge = rim * (0.14 + 2.3 * ease((d + 0.08) * 1.65)),
          ocean = earth[k + 2] > earth[k + 1];
        const glint = ocean && d > 0 ? 98 * (1 - c) * Math.pow(clamp((d + z) * halfScale), 68) : 0;
        out[p] = glint + earth[k] * f + c * lit * 242 + edge * 153 + a;
        out[p + 1] =
          glint * 0.91 +
          (earth[k + 1] + (ocean ? 26 : 5)) * f +
          c * lit * 244 +
          edge * 212 +
          a * 0.69;
        out[p + 2] =
          glint * 0.67 +
          (earth[k + 2] + (ocean ? 52 : 5)) * f +
          c * lit * 249 +
          edge * 298 +
          a * 0.27;
      } else {
        const shade = d > 0 ? cloudShadow(x, y, z, lx, ly) : 0;
        const light = 0.092 + 0.9 * sqrt(Math.max(0, d)) * (1 - shade);
        const k = at * 3,
          edge = rim * ease(d * 2.2);
        out[p] = maps.air[k] * light + edge * 62;
        out[p + 1] = maps.air[k + 1] * light + edge * 52;
        out[p + 2] = maps.air[k + 2] * light + edge * 46 + 8 * (1 - light);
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
      (gap ? 0.04 : 0.31 + 0.4 * rand() + 0.11 * sin(j * 0.31)) *
      (j < 36 ? 0.38 : j > 207 ? 0.55 : 1);
    c.globalAlpha = bright;
    c.strokeStyle = j % 4 ? '#ffdaa0' : '#bd844a';
    c.lineWidth = 0.006;
    c.beginPath();
    c.ellipse(0, 0, r, ringSlope * r, 0, begin, begin + Math.PI);
    c.stroke();
  }
  for (let j = 0; j < 3300; j++) {
    const a = begin + rand() * Math.PI,
      r = 1.24 + rand() * 1.04;
    c.globalAlpha = rand() * 0.8;
    c.fillStyle = '#fff5d6';
    c.fillRect(r * cos(a), r * ringSlope * sin(a), 0.007, 0.007);
  }
  return buf;
}
