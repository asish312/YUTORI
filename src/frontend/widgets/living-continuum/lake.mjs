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
      perspective = 1 / (0.28 + d * 1.15);
    const z = perspective * 26;
    const amplitude = (0.008 + 0.022 * d) * Math.min(1, d * 18);
    const fresnel = 0.72 - 0.5 * d;
    const reach = 0.54 * d;
    const y = line + lakeH * d;
    const rings = wakes.filter((r) => Math.abs(r.y - y) < 35);
    for (let i = 0; i < W; i++, k += 4) {
      const u = i / W,
        x = (u - 0.5) * aspect * perspective * 14;
      const a = swell(x * 0.48 + t * 0.18, z * 0.75 - t * 0.36);
      const b = swell(x * 1.12 - t * 0.32, z * 1.65 + t * 0.52 + a * 0.32);
      const fine = swell(x * 1.85 + t * 0.24, z * 3.1 - t * 0.72 + b * 0.28);
      let slope = 0.48 * a + 0.34 * b + 0.18 * fine;
      for (const r of rings) {
        const age = t - r.born;
        const dist = Math.sqrt((u * w - r.x) ** 2 + ((y - r.y) * 4.2) ** 2);
        const delta = dist - age * 48;
        if (Math.abs(delta) < 19)
          slope += Math.cos(delta * 0.55) * (1 - Math.abs(delta) / 19) * (1 - age / 2.3) * 0.85;
      }
      const row = Math.max(0, Math.min(H - 1, Math.floor(H * (1 - reach - amplitude * slope))));
      const col = Math.max(0, Math.min(W - 1, Math.floor(i + W * amplitude * 0.28 * (a + b))));
      const p = 4 * (row * W + col);
      const dx = (u * w - light) / ((0.065 + 0.16 * d) * h) + a * 0.22;
      const shine = Math.max(0, 1 - dx * dx * 0.55) * (0.65 + 0.35 * Math.max(0, slope));
      const flash = shine * shine * (night ? 105 : 130) * Math.min(1, d * 14) * (1 - 0.68 * d);
      const glint = Math.max(0, slope - 0.25) ** 2 * 24;
      const depthTint = 1 - fresnel;
      pixels[k] = sky[p] * fresnel + tint[0] * depthTint + flash + glint;
      pixels[k + 1] =
        sky[p + 1] * fresnel + tint[1] * depthTint + flash * (warm ? 0.82 : 0.96) + glint;
      pixels[k + 2] =
        sky[p + 2] * fresnel + tint[2] * depthTint + flash * (warm ? 0.64 : 1) + glint;
      pixels[k + 3] = 255;
    }
  }
  brush.putImageData(frame, 0, 0);
  c.drawImage(surface, 0, line, w, lakeH);
}
