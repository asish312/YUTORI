// Project the water surface in perspective. Reuse a small sky capture so the
// same reflections also work on mobile devices without WebGL.
import { scatter } from './first-light.mjs';

// A periodic 32 x 32 spectrum. Project the real component after an inverse
// FFT along each axis. Zoomed copies supply the finer waves between crests.
const N = 32,
  samples = new Float32Array(N * N),
  imag = new Float32Array(N * N);
const modes = Array.from(samples, (_, i) => {
  const x = (((i % N) + N / 2) % N) - N / 2,
    y = ((Math.floor(i / N) + N / 2) % N) - N / 2;
  const k = Math.hypot(x, y);
  return {
    a: k ? (0.17 * (0.2 + Math.abs(0.45 * x + 0.89 * y) / k)) / k ** 1.38 : 0,
    phase: scatter(i * 3.71) * Math.PI * 2,
    speed: Math.sqrt(9.81 * k * 0.09)
  };
});
/** @param {number} offset @param {number} stride */
function inverse(offset, stride) {
  for (let i = 1, j = 0; i < N; i++) {
    let bit = N >> 1;
    while (j & bit) {
      j ^= bit;
      bit >>= 1;
    }
    j ^= bit;
    if (i < j) {
      const a = offset + i * stride,
        b = offset + j * stride;
      const r = samples[a],
        q = imag[a];
      samples[a] = samples[b];
      imag[a] = imag[b];
      samples[b] = r;
      imag[b] = q;
    }
  }
  for (let span = 2; span <= N; span *= 2) {
    const half = span / 2;
    for (let j = 0; j < half; j++) {
      const angle = (2 * Math.PI * j) / span,
        cs = Math.cos(angle),
        sn = Math.sin(angle);
      for (let i = j; i < N; i += span) {
        const a = offset + i * stride,
          b = a + half * stride;
        const r = samples[b] * cs - imag[b] * sn,
          q = samples[b] * sn + imag[b] * cs;
        samples[b] = samples[a] - r;
        imag[b] = imag[a] - q;
        samples[a] += r;
        imag[a] += q;
      }
    }
  }
}
/** Frequency amplitudes are already in surface units. @param {number} time */
function spectrum(time) {
  for (let i = 0; i < modes.length; i++) {
    const m = modes[i],
      a = m.phase + time * m.speed;
    samples[i] = m.a * Math.cos(a);
    imag[i] = m.a * Math.sin(a);
  }
  for (let j = 0; j < N; j++) inverse(j * N, 1);
  for (let j = 0; j < N; j++) inverse(j, N);
}
function swell(/** @type {number} */ x, /** @type {number} */ z) {
  const ix = Math.floor(x),
    iz = Math.floor(z);
  const l = ix & (N - 1),
    r = (ix + 1) & (N - 1),
    a = (iz & (N - 1)) * N,
    b = ((iz + 1) & (N - 1)) * N;
  const f = x - ix,
    g = z - iz;
  const top = samples[a + l] + f * (samples[a + r] - samples[a + l]);
  const bottom = samples[b + l] + f * (samples[b + r] - samples[b + l]);
  return top + g * (bottom - top);
}
function buffers() {
  const source = document.createElement('canvas');
  const surface = document.createElement('canvas');
  return {
    source,
    surface,
    mirror: source.getContext('2d', { willReadFrequently: true }),
    brush: surface.getContext('2d')
  };
}
/** @type {ReturnType<typeof buffers>|undefined} */
let cache;
/** @type {ImageData|undefined} */
let frame;
/** @type {Path2D|undefined} */
let forest;
let lastPaint = -Infinity,
  lastPhase = '';

/** Soft, natural alpine shoreline contours with layered depth haze (zero spiky cutout trees).
 * @param {CanvasRenderingContext2D} c @param {number} w @param {number} h
 * @param {number} line @param {string} phase */
export function shoreline(c, w, h, line, phase) {
  if (!forest) {
    forest = new Path2D();
    forest.moveTo(0, 6);
    for (let x = 0; x <= 1000; x += 5) {
      const edge = Math.max(0, Math.abs(x - 500) / 500 - 0.34);
      const swell =
        Math.sin(x * 0.017) * 3.8 +
        Math.sin(x * 0.043 + 1.2) * 1.9 +
        Math.cos(x * 0.089 + 0.4) * 0.85;
      const crown =
        edge * (32 + Math.sin(x * 0.026) * 6 + Math.sin(x * 0.071 + 0.8) * 2.4) +
        Math.max(0, swell * edge * 1.15);
      forest.lineTo(x, -Math.max(0, crown));
    }
    forest.lineTo(1000, 6);
    forest.closePath();
  }
  const scaleY = Math.min(w / 700, h / 740);
  c.save();
  c.translate(0, line);
  // Subtle distant misty bank behind the main shoreline for natural aerial depth
  c.save();
  c.scale(w / 1000, scaleY * 1.38);
  c.translate(0, -1.5);
  c.fillStyle =
    phase === 'day'
      ? 'rgba(34, 62, 78, 0.36)'
      : phase === 'dawn'
        ? 'rgba(38, 42, 62, 0.40)'
        : phase === 'dusk'
          ? 'rgba(28, 30, 50, 0.42)'
          : 'rgba(10, 20, 38, 0.48)';
  c.fill(forest);
  c.restore();

  // Foreground soft wooded bank — smooth organic silhouette hugging the water edge
  c.scale(w / 1000, scaleY);
  const bank = c.createLinearGradient(0, -48, 0, 4);
  if (phase === 'day') {
    bank.addColorStop(0, '#1e3c48');
    bank.addColorStop(1, '#0e222c');
  } else if (phase === 'dawn') {
    bank.addColorStop(0, '#23283d');
    bank.addColorStop(1, '#0e1524');
  } else if (phase === 'dusk') {
    bank.addColorStop(0, '#1a1e33');
    bank.addColorStop(1, '#0b1020');
  } else {
    bank.addColorStop(0, '#0a162a');
    bank.addColorStop(1, '#040a16');
  }
  c.fillStyle = bank;
  c.fill(forest);
  c.restore();
}

/** @param {CanvasRenderingContext2D} c @param {number} w @param {number} h
 * @param {number} line @param {number} t @param {string} phase @param {number} light
 * @param {{x:number,y:number,born:number}[]} ripples */
export function reflectLake(c, w, h, line, t, phase, light, ripples) {
  const { source, surface, mirror, brush } = (cache ??= buffers());
  if (!brush || !mirror) {
    c.fillStyle = '#16314a';
    c.fillRect(0, line, w, h - line);
    return;
  }
  const lakeH = h - line;
  const economy = document.documentElement.dataset.quality === 'economy' || w < 600;
  const W = Math.max(1, Math.min(Math.round(w), economy ? 224 : 448));
  const H = Math.max(1, Math.min(Math.round(lakeH), economy ? 72 : 112));
  if (!frame || frame.width !== W || frame.height !== H) {
    source.width = surface.width = W;
    source.height = surface.height = H;
    frame = brush.createImageData(W, H);
    lastPaint = -Infinity;
  }
  if (phase === lastPhase && t >= lastPaint && t - lastPaint < (economy ? 0.083 : 0.049)) {
    c.drawImage(surface, 0, line, w, lakeH);
    return;
  }
  lastPaint = t;
  lastPhase = phase;
  spectrum(t);
  const tr = c.getTransform();
  mirror.save();
  mirror.clearRect(0, 0, W, H);
  // Softly blur the captured sky/mountain source so ripples never tear sharp dark silhouettes into shards.
  if ('filter' in mirror) mirror.filter = 'blur(1px)';
  mirror.drawImage(c.canvas, tr.e, tr.f, w * tr.a, line * tr.d, 0, 0, W, H);
  mirror.restore();
  const sky = mirror.getImageData(0, 0, W, H).data;
  const pixels = frame.data;
  const night = phase === 'night',
    warm = phase === 'dusk' || phase === 'dawn';
  const tint = night ? [6, 18, 38] : warm ? [24, 34, 58] : [14, 58, 78];
  const wakes = ripples.filter((r) => t >= r.born && t - r.born < 2.3).slice(-4);
  const aspect = w / h;
  for (let j = 0, k = 0; j < H; j++) {
    const d = j / H,
      perspective = 1 / (0.34 + d * 1.25);
    const z = perspective * 22;
    const amplitude = (0.024 + 0.085 * d) * Math.min(1, d * 16);
    const fresnel = (0.64 - 0.42 * d) * (0.9 + 0.1 * Math.sin(j * 0.15 + t * 0.5));
    const reach = 0.6 * d;
    const y = line + lakeH * d;
    const rings = wakes.filter((r) => Math.abs(r.y - y) < 35);
    for (let i = 0; i < W; i++, k += 4) {
      const u = i / W,
        x = (u - 0.5) * aspect * perspective * 12;
      const a = swell(x * 0.42 + t * 0.16, z * 0.72 - t * 0.34);
      const b = swell(x * 0.96 - t * 0.28, z * 1.55 + t * 0.48 + a * 0.24);
      const fine = swell(x * 1.65 + t * 0.22, z * 2.8 - t * 0.64 + b * 0.2);
      let slope = 0.84 * a + 0.45 * b + 0.26 * fine;
      for (const r of rings) {
        const age = t - r.born;
        const dist = Math.sqrt((u * w - r.x) ** 2 + ((y - r.y) * 4.2) ** 2);
        const delta = dist - age * 48;
        if (Math.abs(delta) < 19)
          slope += Math.cos(delta * 0.55) * (1 - Math.abs(delta) / 19) * (1 - age / 2.3) * 0.75;
      }
      const row = Math.max(0, Math.min(H - 1, Math.floor(H * (1 - reach - amplitude * slope))));
      const col = Math.max(0, Math.min(W - 1, Math.floor(i + W * amplitude * 0.22 * (a + b))));
      const colL = Math.max(0, col - 2),
        colR = Math.min(W - 1, col + 2);
      const p = 4 * (row * W + col),
        pL = 4 * (row * W + colL),
        pR = 4 * (row * W + colR);
      const sr = (sky[pL] + sky[p] * 2 + sky[pR]) * 0.25;
      const sg = (sky[pL + 1] + sky[p + 1] * 2 + sky[pR + 1]) * 0.25;
      const sb = (sky[pL + 2] + sky[p + 2] * 2 + sky[pR + 2]) * 0.25;
      const dx = (u * w - light) / ((0.075 + 0.17 * d) * h) + a * 0.16;
      const shine = Math.max(0, 1 - dx * dx * 0.52) * (0.38 + 0.98 * Math.max(0, slope));
      const flash = shine * shine * (night ? 92 : 112) * Math.min(1, d * 12) * (1 - 0.65 * d);
      const glint = Math.max(0, slope - 0.28) ** 2 * 64;
      const depthTint = 1 - fresnel;
      pixels[k] = sr * fresnel + tint[0] * depthTint + flash + glint;
      pixels[k + 1] = sg * fresnel + tint[1] * depthTint + flash * (warm ? 0.84 : 0.96) + glint;
      pixels[k + 2] = sb * fresnel + tint[2] * depthTint + flash * (warm ? 0.66 : 1) + glint;
      pixels[k + 3] = 255;
    }
  }
  brush.putImageData(frame, 0, 0);
  c.drawImage(surface, 0, line, w, lakeH);
}
