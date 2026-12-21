import { mist } from './mist.mjs';
import { light, seed } from './grove.mjs';

/** @typedef {CanvasRenderingContext2D} Brush */
/** Sample emissive surfaces once. Each speck has a resting position, depth,
 * color and flight phase. No per-frame pixel reads or deformation of the plate.
 * @param {HTMLImageElement} image */
function sample(image) {
  const surface = document.createElement('canvas');
  const w = (surface.width = 480),
    h = (surface.height = 229);
  const g = surface.getContext('2d');
  /** @type {{x:number,y:number,z:number,phase:number,color:string}[]} */
  const points = [];
  if (!g) return points;
  g.drawImage(image, 0, 0, w, h);
  const pixels = g.getImageData(0, 0, w, h).data;
  for (let i = 0; i < 36000 && points.length < 4500; i++) {
    const k = (i * 17389 + 101) % (w * h),
      p = k * 4;
    const r = pixels[p],
      b = pixels[p + 2],
      v = pixels[p + 1];
    const strength = Math.max(r, b, v) / 255;
    if (strength < 0.12 || seed(i * 7) > strength * 0.9) continue;
    points.push({
      x: (k % w) / w - 0.5,
      y: Math.floor(k / w) / h - 0.5,
      z: seed(i + 194),
      phase: seed(i + 429) * 6.283,
      color: r > b * 1.2 ? '#ff9b47' : b > r * 1.2 ? '#66dbff' : '#fff5cc'
    });
  }
  return points;
}
/** @param {HTMLElement} host @param {()=>void} refresh */
export function visions(host, refresh) {
  const scenes = ['vishnu', 'shiva', 'confluence'];
  const plates = scenes
    .map((name) => document.getElementById('art-' + name))
    .filter((n) => n instanceof HTMLImageElement);
  /** @type {Map<HTMLImageElement,ReturnType<typeof sample>>} */
  const fields = new Map();
  let start = 0,
    index = 0,
    advance = false;
  function next() {
    advance = true;
    refresh();
  }
  host.addEventListener('vision-next', next);
  for (const image of plates) image.addEventListener('load', refresh);
  /** @param {Brush} c @param {number} w @param {number} h @param {number} now @param {boolean} still @param {number} density @param {number} tilt */
  function paint(c, w, h, now, still, density, tilt) {
    if (!start) start = now;
    const guide = host.parentElement?.querySelector('.breath-guide:not([hidden])');
    const breathing = guide instanceof HTMLElement;
    if (advance || (!still && !breathing && now - start >= 24000)) {
      start = now;
      index = (index + 1) % scenes.length;
      advance = false;
    }
    const t = still ? 0 : (now - start) / 1000;
    const p = breathing ? ((now - Number(guide.dataset.start)) / 1000) % 10 : 0;
    const breath = still
      ? 0.5
      : breathing
        ? p < 4
          ? p / 4
          : 1 - (p - 4) / 6
        : 0.5 - 0.5 * Math.cos(t * 0.54);
    const ramp =
      still || breathing ? 1 : Math.min(1, 0.27 + t * 0.48, Math.max(0.05, (24 - t) * 0.52));
    // Current builds omit the old plates. Keep the scene keys and breathing controls.
    if (!plates.length) {
      const tone = ['#58ceff', '#ff994f', '#b897ff'][index];
      const size = Math.min(w, h) * (0.31 + 0.065 * breath);
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.translate(w / 2 + tilt * 12, h / 2);
      c.rotate(index === 0 ? -0.43 : index === 1 ? 0.61 : 0);
      light(c, 0, 0, size * 2, tone, 0.48 * ramp);
      light(c, 0, 0, size * 0.42, '#ffdfa0', ramp);
      for (let i = 0; i < 38; i++) {
        const radius = size * (0.28 + i / 48);
        c.beginPath();
        c.ellipse(
          0,
          0,
          radius,
          radius * (index === 1 ? 0.95 : 0.32),
          i * 0.014 + t * 0.04,
          0,
          Math.PI * 2
        );
        c.globalAlpha = ramp * (0.04 + 0.15 * seed(i));
        c.strokeStyle = tone;
        c.stroke();
        if (index === 2) {
          c.save();
          c.scale(1, -1);
          c.beginPath();
          c.ellipse(0, 0, radius, radius * 0.32, i * 0.014 + t * 0.04, 0, Math.PI * 2);
          c.strokeStyle = '#6ee4cc';
          c.stroke();
          c.restore();
        }
      }
      for (let i = 0; i < 1600 * density; i++) {
        const d = seed(i) * 1.3;
        const a = (i % 3) * 2.094 + d * 5 + t * 0.23 + (seed(i + 184) - 0.5) * 0.56;
        const x = size * d * Math.cos(a);
        const y = size * d * Math.sin(a) * (index === 1 ? 1 : 0.55);
        const r = 0.7 + seed(i + 13) ** 4 * 2.3;
        c.fillStyle = i % 3 ? tone : '#fff1d0';
        c.globalAlpha = ramp * (0.7 + 0.3 * Math.sin(i + t));
        c.fillRect(x, y, r, r);
        if (r > 2.7) light(c, x, y, 9, tone, 0.58 * ramp);
      }
      c.restore();
      if (host.dataset.vision !== scenes[index]) host.dataset.vision = scenes[index];
      return;
    }
    const image = plates[index];
    if (!image.src && image.dataset.src) image.src = image.dataset.src;
    if (!image.naturalWidth) return;
    if (!still && !breathing && now - start > 19000) {
      const upcoming = plates[(index + 1) % plates.length];
      if (!upcoming.src && upcoming.dataset.src) upcoming.src = upcoming.dataset.src;
    }
    const move = still ? 0 : 0.5 - 0.5 * Math.cos(t * 0.22);
    const ratio = image.naturalWidth / image.naturalHeight;
    const width =
      Math.max(w, Math.min(h * ratio, w * (index === 2 ? 1.62 : 2.22))) * (1 + 0.068 * move);
    const height = width / ratio,
      size = Math.min(width, h);
    const x0 = w * 0.5 + Math.min(12, (width - w) * 0.24) * tilt;
    const y0 = h * 0.5 + Math.max(0, height - h) * 0.28;
    const cold = index === 0;
    const tone = cold ? '#36ccff' : '#ff702d';
    if (host.dataset.vision !== image.id.slice(4)) host.dataset.vision = image.id.slice(4);
    c.save();
    c.translate(x0, y0);
    c.globalAlpha = ramp * 0.82;
    c.drawImage(image, -width / 2, -height / 2, width, height);
    c.globalAlpha = 1;
    const fade = c.createLinearGradient(0, -height / 2, 0, height / 2);
    for (const [stop, alpha] of [
      [0, 1],
      [0.09, 0.04],
      [0.52, 0],
      [0.86, 0.04],
      [1, 1]
    ])
      fade.addColorStop(stop, 'rgba(0,0,0,' + alpha + ')');
    c.fillStyle = fade;
    c.fillRect(-width / 2 - 1, -height / 2 - 1, width + 2, height + 2);
    if (height < h) {
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 8; i++) {
        const side = i % 2 ? 1 : -1;
        light(
          c,
          w * 0.34 * Math.cos(t * 0.094 + i),
          side * height * 0.42,
          h * (0.27 + 0.13 * seed(i)),
          i % 3 ? tone : '#7d62bf',
          ramp * 0.105
        );
      }
      c.globalCompositeOperation = 'source-over';
    }
    c.globalCompositeOperation = 'lighter';
    light(c, 0, 0, size * (0.19 + 0.29 * breath), tone, (breathing ? 0.34 : 0.12) * breath);
    if (index === 0) {
      // A rotating disc seen at a grazing angle above the raised hand.
      c.save();
      c.translate(-0.187 * width, -0.276 * height);
      c.scale(1, 0.174 + 0.016 * Math.sin(t * 1.65));
      const radius = width * 0.052;
      for (let n = 0; n < 32; n++) {
        const angle = (n * Math.PI) / 16 + t * 1.43;
        c.rotate(Math.PI / 16 + (n === 0 ? t * 1.43 : 0));
        c.globalAlpha = ramp * (0.38 + 0.34 * Math.cos(angle * 3 - t));
        c.strokeStyle = '#ffdc89';
        c.lineWidth = radius * 0.027;
        c.beginPath();
        c.moveTo(radius * 0.45, 0);
        c.quadraticCurveTo(radius * 0.69, radius * 0.16, radius, 0.13 * radius);
        c.lineTo(radius * 0.93, 0);
        c.stroke();
      }
      c.restore();
    }
    if (index === 1) {
      // Small, rising tongues of fire follow the three tips of the trident.
      for (const [x, y] of [
        [-0.22, -0.352],
        [-0.25, -0.4],
        [-0.19, -0.352]
      ]) {
        for (let k = 0; k < 26; k++) {
          const u = (t * 0.94 + k / 26) % 1;
          const flicker = Math.sin(u * 5 - t * 7 + x * 97) + 0.42 * Math.sin(u * 17 - t * 11);
          light(
            c,
            width * (x + 0.005 * u * flicker),
            height * (y - u * 0.057),
            height * 0.018 * (1 - u * 0.92),
            '#ff902e',
            ramp * (1 - u) * 0.34
          );
        }
      }
    }
    c.save();
    c.translate(-w / 2, 0);
    mist(c, w, height * 0.39, height * 0.34, t, ramp * 0.115);
    if (index === 2) mist(c, w, height * 0.215, height * 0.24, t * 1.35, ramp * 0.13);
    c.restore();
    if (density) {
      if (!fields.has(image)) fields.set(image, sample(image));
      const points = fields.get(image) || [];
      const limit = points.length * density * (w < 680 ? 0.56 : 1);
      for (let i = 0; i < limit; i++) {
        const a = points[i],
          wave = t * (0.52 + a.z * 0.56) + a.phase;
        const drift = (1 - ramp) * 0.47 + 0.045 * Math.pow((1 + Math.cos(wave)) * 0.5, 6);
        const lens = 1 / (1 - drift * a.z);
        const x = (a.x * width + height * drift * Math.sin(wave + a.y * 10)) * lens;
        const y = (a.y * height - height * drift * (0.64 + a.z)) * lens;
        const r = 0.55 + 1.24 * a.z ** 4;
        const alpha =
          (0.22 + 0.75 * ((1 + Math.sin(2.2 * wave)) * 0.5) ** 3) * (0.55 + 0.45 * ramp);
        if (i % 49 === 0) light(c, x, y, 13 * r, a.color, alpha * 0.68);
        c.globalAlpha = alpha;
        c.fillStyle = a.color;
        c.fillRect(x, y, r, r);
      }
      // Near dust crosses the camera faster. Expose a short segment of each ray.
      for (let i = 0; i < 310 * density; i++) {
        const a = seed(i * 9) * 6.283,
          z = 1 - ((seed(i + 48) + t * (0.022 + 0.026 * seed(i + 3))) % 1);
        const lens = 1 / (0.13 + z);
        const x = Math.cos(a) * w * 0.136 * lens,
          y = Math.sin(a) * h * 0.136 * lens;
        const color = index === 2 && x < 0 ? '#68d9ff' : i % 5 ? tone : '#ffdead';
        c.globalAlpha = Math.sin(z * Math.PI) * 0.74;
        c.strokeStyle = color;
        c.lineWidth = 0.28 + lens * 0.34;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x * (1 + 0.005 * lens), y * (1 + 0.005 * lens));
        c.stroke();
      }
      if (cold)
        for (let i = 0; i < 180 * density; i++) {
          const angle = t * 1.24 + seed(i) * 6.283,
            r = 0.046 + 0.005 * seed(i + 13);
          light(
            c,
            width * (-0.184 + Math.cos(angle) * r),
            height * (-0.275 + Math.sin(angle) * 0.014),
            1.2 + 3 * seed(i + 9),
            '#ffe6af',
            ramp * (0.42 + 0.4 * Math.cos(angle - t * 3))
          );
        }
    }
    light(
      c,
      width * [0, 0.037, 0.005][index],
      height * [0.416, -0.436, 0.14][index],
      height * (0.07 + 0.12 * breath),
      '#ffd998',
      0.55 * ramp
    );
    c.restore();
  }
  return {
    select(/** @type {number} */ position) {
      index = position;
      start = 0;
      advance = false;
    },
    paint,
    reset() {
      start = 0;
      index = 0;
      advance = false;
    },
    dispose() {
      host.removeEventListener('vision-next', next);
      for (const image of plates) image.removeEventListener('load', refresh);
      fields.clear();
    }
  };
}
