import { seed } from './grove.mjs';
// Sample a periodic, multi-scale density field. Its soft top and bottom edges
// let several banks of vapour drift past one another at different depths.
/** @type {HTMLCanvasElement | undefined} */
let texture;
function vapour() {
  if (texture) return texture;
  const layer = document.createElement('canvas');
  layer.width = 512;
  layer.height = 96;
  const c = layer.getContext('2d');
  if (!c) return;
  const map = c.createImageData(512, 96);
  for (let y = 0; y < 96; y++) {
    for (let x = 0; x < 512; x++) {
      let noise = 0;
      for (let n = 4; n <= 128; n *= 2) {
        const u = (x * n) / 512,
          v = (y * n) / 256;
        const k = Math.floor(u),
          j = Math.floor(v) * 137 + n * 73;
        const f = u - k,
          g = v - Math.floor(v);
        const a = f * f * (3 - 2 * f),
          b = g * g * (3 - 2 * g);
        const next = (k + 1) % n;
        noise +=
          ((1 - b) * (seed(k + j) * (1 - a) + seed(next + j) * a) +
            b * (seed(k + j + 137) * (1 - a) + seed(next + j + 137) * a) -
            0.5) *
          Math.sqrt(4 / n);
      }
      const i = (y * 512 + x) * 4;
      map.data[i] = 152;
      map.data[i + 1] = 178;
      map.data[i + 2] = 210;
      map.data[i + 3] = Math.max(0, noise + 0.13) * 255 * Math.sin((y * Math.PI) / 96) ** 2;
    }
  }
  c.putImageData(map, 0, 0);
  texture = layer;
  return layer;
}
/** @param {CanvasRenderingContext2D} c @param {number} w @param {number} y @param {number} depth @param {number} t @param {number} alpha */
export function mist(c, w, y, depth, t, alpha) {
  const sheet = vapour();
  if (!sheet) return;
  c.save();
  c.globalCompositeOperation = 'screen';
  for (let i = 0; i < 2; i++) {
    const start = w * ((t * (0.009 + 0.005 * i) + 0.47 * i) % 1);
    const top = y - depth * (0.57 - i * 0.18 + 0.08 * Math.sin(t * 0.38 + i));
    c.globalAlpha = alpha * (0.8 + 0.2 * Math.sin(t * 0.37 + i));
    c.drawImage(sheet, start - w, top, w, depth);
    c.drawImage(sheet, start, top, w, depth);
  }
  c.restore();
}
