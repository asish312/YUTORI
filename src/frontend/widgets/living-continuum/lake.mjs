// Project the water surface in perspective. Reuse a small sky capture so the
// same reflections also work on mobile devices without WebGL.
import { scatter } from './first-light.mjs';

// Two wind directions sample the same tile at different scales and speeds.
const samples = Float32Array.from({ length: 65536 }, (_, i) => scatter(i) * 2 - 1);
function swell(/** @type {number} */ x, /** @type {number} */ z) {
  const ix = Math.floor(x),
    iz = Math.floor(z);
  const l = ix & 255,
    r = (ix + 1) & 255,
    a = (iz & 255) << 8,
    b = ((iz + 1) & 255) << 8;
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
  const W = Math.max(1, Math.min(Math.round(w), economy ? 390 : 820));
  const H = Math.max(1, Math.min(Math.round(lakeH), economy ? 144 : 220));
  if (!frame || frame.width !== W || frame.height !== H) {
    source.width = surface.width = W;
    source.height = surface.height = H;
    frame = brush.createImageData(W, H);
  }
  const tr = c.getTransform();
  mirror.drawImage(c.canvas, tr.e, tr.f, w * tr.a, line * tr.d, 0, 0, W, H);
  const sky = mirror.getImageData(0, 0, W, H).data;
  const pixels = frame.data;
  const night = phase === 'night',
    warm = phase === 'dusk' || phase === 'dawn';
  const tint = night ? [3, 13, 32] : warm ? [20, 29, 53] : [6, 53, 68];
  const wakes = ripples.filter((r) => t >= r.born && t - r.born < 2.3).slice(-4);
  const aspect = w / h;
  for (let j = 0, k = 0; j < H; j++) {
    const d = j / H,
      perspective = 1 / (0.21 + d);
    const z = perspective * 31;
    const amplitude = (0.014 + 0.052 * d) * Math.min(1, d * 25);
    const fresnel = 0.84 - 0.49 * d;
    const reach = 0.6 * d;
    const y = line + lakeH * d;
    const rings = wakes.filter((r) => Math.abs(r.y - y) < 35);
    for (let i = 0; i < W; i++, k += 4) {
      const u = i / W,
        x = (u - 0.5) * aspect * perspective * 16;
      const a = swell(x * 0.7 + t * 0.25, z * 0.52 - t * 0.52);
      const b = swell(x * 1.53 - t * 0.56, z * 1.49 + t * 0.85 + a * 0.65);
      const fine = swell(x * 2.21 + t * 0.37, z * 2.83 - t * 1.17 + b * 0.72);
      const chop = swell(x * 4.26 - t * 0.64, z * 4.05 + t * 1.73 + fine * 0.83);
      let slope = 0.46 * a + 0.46 * b + 0.37 * fine + 0.29 * chop;
      for (const r of rings) {
        const age = t - r.born;
        const dist = Math.sqrt((u * w - r.x) ** 2 + ((y - r.y) * 4.2) ** 2);
        const delta = dist - age * 48;
        if (Math.abs(delta) < 19)
          slope += Math.cos(delta * 0.55) * (1 - Math.abs(delta) / 19) * (1 - age / 2.3) * 1.2;
      }
      const row = Math.max(0, Math.min(H - 1, Math.floor(H * (1 - reach - amplitude * slope))));
      const col = Math.max(0, Math.min(W - 1, Math.floor(i + W * amplitude * 0.12 * (b + fine))));
      const p = 4 * (row * W + col);
      const dx = (u * w - light) / ((0.042 + 0.12 * d) * h) + b * 0.43;
      const shine = Math.max(0, 1 - dx * dx * 0.63 - Math.abs(slope - 0.31) * 2.6);
      const flash = shine ** 3 * (night ? 195 : 240) * Math.min(1, d * 22) * (1 - 0.63 * d);
      const glint = Math.max(0, slope - 0.48) ** 2 * 65;
      const strength = fresnel + 0.085 * chop + 0.042 * fine;
      pixels[k] = sky[p] * strength + tint[0] * (1 - fresnel) + flash + glint;
      pixels[k + 1] =
        sky[p + 1] * strength + tint[1] * (1 - fresnel) + flash * (warm ? 0.77 : 0.97) + glint;
      pixels[k + 2] =
        sky[p + 2] * strength + tint[2] * (1 - fresnel) + flash * (warm ? 0.52 : 1) + glint;
      pixels[k + 3] = 255;
    }
  }
  brush.putImageData(frame, 0, 0);
  c.drawImage(surface, 0, line, w, lakeH);
}
