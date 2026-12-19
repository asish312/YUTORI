// A rotating gas giant, rendered locally. Precompute the inverse orthographic
// projection once. Only the texture longitude changes as the clouds turn.
const tau = Math.PI * 2;
/** @typedef {CanvasRenderingContext2D} Brush */
/** @param {number} i */
function hash(i) {
  const n = Math.sin(i * 48.388) * 19847.12;
  return n - Math.floor(n);
}
/** @param {number} size */
function globe(size) {
  const image = document.getElementById('art-storms');
  if (image instanceof HTMLImageElement && !image.src && image.dataset.src)
    image.src = image.dataset.src;
  if (!(image instanceof HTMLImageElement) || !image.naturalWidth) return;
  const disc = document.createElement('canvas');
  disc.width = 1024;
  disc.height = 512;
  const c = disc.getContext('2d', { willReadFrequently: true });
  if (!c) return;
  c.drawImage(image, 0, 0, 1024, 512);
  const map = c.getImageData(0, 0, 1024, 512).data;
  // Feather the longitude seam.
  for (let y = 0; y < 512; y++)
    for (let x = 0; x < 32; x++)
      for (let k = 0; k < 3; k++) {
        const i = (y * 1024 + x) * 4 + k,
          j = (y * 1024 + 1023 - x) * 4 + k;
        const d = (map[j] - map[i]) * (1 - x / 32) * 0.5;
        map[i] += d;
        map[j] -= d;
      }
  disc.width = disc.height = size;
  const pixels = c.createImageData(size, size),
    out = pixels.data;
  const n = size * size,
    uv = new Uint32Array(n),
    shade = new Float32Array(n),
    rim = new Float32Array(n);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x,
        a = (2 * (x + 0.5)) / size - 1,
        b = (2 * (y + 0.5)) / size - 1;
      if (a * a + b * b > 1) continue;
      const z = Math.sqrt(1 - a * a - b * b);
      const v = b * 0.9798 - z * 0.2;
      const u = Math.atan2(a, z * 0.9798 + b * 0.2);
      uv[i] =
        Math.floor((0.5 + Math.asin(Math.min(1, Math.max(-1, v))) / Math.PI) * 511) * 1024 +
        Math.floor(512 + (u * 1024) / tau);
      const light = -0.89 * a - 0.43 * b + 0.19 * z;
      const haze = Math.max(0, 1 - 1.05 * z);
      shade[i] = 0.043 + 1.04 * Math.pow((light + Math.sqrt(light * light + 0.055)) * 0.5, 0.8);
      rim[i] = (1.1 + light * 0.85) * Math.pow(haze, 3);
      out[4 * i + 3] = 255;
    }
  let prior = -1;
  /** @param {number} time */
  return (time) => {
    const turn = Math.floor(time * 12 + 152) & 1023;
    if (prior !== turn) {
      prior = turn;
      for (let i = 0; i < n; i++) {
        const f = shade[i];
        if (!f) continue;
        const p = uv[i],
          j = 4 * ((p & ~1023) + ((p + turn) & 1023)),
          r = rim[i];
        out[i * 4] = map[j] * f + 118 * r + 2;
        out[i * 4 + 1] = map[j + 1] * f + 118 * r + 7;
        out[i * 4 + 2] = map[j + 2] * f + 165 * r + 23;
      }
      c.putImageData(pixels, 0, 0);
    }
    return disc;
  };
}
// The smooth ring bands are invariant. Cache their two depth layers separately.
/** @type {HTMLCanvasElement[]} */
const bands = [];
/** @param {number} pass */
function ringTexture(pass) {
  if (bands[pass]) return bands[pass];
  const r = innerWidth < 600 ? 180 : 340;
  const layer = document.createElement('canvas');
  layer.width = 5 * r;
  layer.height = r;
  const c = layer.getContext('2d');
  if (!c) return;
  c.translate(r * 2.5, r * 0.5);
  const lit = c.createLinearGradient(-r * 2.4, 0, 2.4 * r, 0);
  lit.addColorStop(0, '#ffdab5');
  lit.addColorStop(0.29, '#ffd3a1');
  lit.addColorStop(0.6, pass ? '#d7aba1' : '#564253');
  lit.addColorStop(0.74, pass ? '#9586a4' : '#463248');
  lit.addColorStop(1, '#ada4bf');
  for (let j = 0; j < 233; j++) {
    const a = 1.26 + j * 0.005;
    if ((j > 157 && j < 169) || j === 102 || j === 197) continue;
    c.strokeStyle = j < 37 ? '#afadde' : lit;
    c.globalAlpha =
      (j < 37 ? 0.11 : j < 158 ? 0.42 : 0.26) *
      (0.63 + hash(j) * 0.54) *
      (0.85 + 0.15 * Math.cos(j * 0.34));
    c.lineWidth = Math.max(0.55, r * 0.0054);
    c.beginPath();
    c.ellipse(0, 0, a * r, a * r * 0.2, 0, pass ? 0 : Math.PI, pass ? Math.PI : tau);
    c.stroke();
  }

  bands[pass] = layer;
  return layer;
}
/** @type {ReturnType<typeof globe>} */
let render;
/** The particles travel in the same inclined ring plane as the painted bands.
 * @param {Brush} c @param {number} r @param {number} time */
export function giant(c, r, time) {
  const body = (render ??= globe(innerWidth < 600 ? 328 : 512))?.(time);
  if (!body) return;
  const halo = c.createRadialGradient(0, 0, r * 0.96, 0, 0, r * 1.64);
  halo.addColorStop(0, '#f5c1ac8a');
  halo.addColorStop(0.14, '#ee997937');
  halo.addColorStop(0.5, '#826fc713');
  halo.addColorStop(1, 'transparent');
  c.fillStyle = halo;
  c.fillRect(-r * 2, -r * 2, r * 4, r * 4);
  for (let pass = 0; pass < 2; pass++) {
    if (pass) c.drawImage(body, -r, -r, r * 2, r * 2);
    const rings = ringTexture(pass);
    if (rings) c.drawImage(rings, -2.5 * r, -0.5 * r, 5 * r, r);
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < (r < 100 ? 1000 : 2100); i++) {
      const distance = 1.21 + hash(i) * 1.39;
      if (distance > 2.044 && distance < 2.1) continue;
      const theta = hash(i + 3812) * tau + (time * 0.55) / Math.pow(distance, 1.5);
      const z = Math.sin(theta);
      if ((z > 0 ? 1 : 0) !== pass) continue;
      const width = 0.24 + hash(i + 241) * Math.min(1.2, r * 0.009);
      c.fillStyle = i % 3 ? '#ffce93' : '#cfceff';
      c.globalAlpha = 0.24 + hash(i + 442) * 0.7;
      c.fillRect(
        distance * r * Math.cos(theta),
        distance * r * z * 0.2 + (hash(i + 23) - 0.5) * r * 0.024,
        width,
        width * 0.7
      );
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
  }
}
