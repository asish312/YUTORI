import { glow, random } from './celestial.mjs';
import { skyDome, clamp } from './firmament.mjs';
/** @typedef {CanvasRenderingContext2D} Brush */
/** @typedef {ReturnType<typeof import('../widgets/living-horizon/index.mjs').horizonClock>} Clock */
/** @param {number} w @param {number} h */
function surface(w, h) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  return el;
}
// Extract foreground occlusion once from the blue sky of the two source plates.
// Keep the ridge intact where white clouds and snow have similar colors.
/** @param {HTMLImageElement} image @param {boolean} tall */
function separate(image, tall) {
  const w = image.naturalWidth,
    h = image.naturalHeight;
  const land = surface(w, h),
    c = land.getContext('2d');
  if (!c) return;
  c.drawImage(image, 0, 0);
  const pixels = c.getImageData(0, 0, w, h),
    rgb = pixels.data;
  for (let i = 0; i < w; i++) {
    const x = i / w;
    let ridge = false;
    const limit = (tall ? 0.7 : 0.627) + (1 - Math.abs(x - 0.5) * 2) * (tall ? 0.036 : 0.086);
    for (let j = 0; j < h * 0.74; j++) {
      const y = j / h,
        p = 4 * (i + j * w),
        r = rgb[p],
        g = rgb[p + 1],
        b = rgb[p + 2];
      // Never punch through a white stream or snow on the foreground cliff.
      const cliff =
        x > (tall ? 0.895 : 0.91) &&
        y > (tall ? 0.57 : 0.42) &&
        x + (y - (tall ? 0.57 : 0.42)) * 0.25 > (tall ? 0.86 : 0.863);
      if (
        (x > 0.84 && y > 0.43 && r < 120 && g < 126 && b < 140) ||
        cliff ||
        (y > limit - 0.02 && (g < 167 || b < 161))
      )
        ridge = true;
      if (ridge) break;
      const leaves =
        clamp(((tall ? 0.172 : 0.31) - x) * 54) * clamp(((tall ? 0.71 : 0.52) - y) * 37);
      const trunk = clamp(((tall ? 0.166 : 0.138) - x) * 56);
      const edge = Math.max(leaves, trunk, clamp((x - (tall ? 0.763 : 0.8)) * 39));
      const blue = clamp((b - g - 3) / 23) * clamp((b - r - 5) / 43) * clamp((b - 50) / 72);
      const clear = Math.max(blue, clamp((g - 150) / 65) * clamp((b - r) / 60));
      const gap = clamp((limit + 0.018 - y) * 29);
      rgb[p + 3] = 255 * (1 - gap * (1 - edge + edge * clear));
    }
  }
  c.putImageData(pixels, 0, 0);
  return land;
}
// Periodic, multi-scale value noise; two layers drift at different wind speeds.
function weather() {
  const clouds = surface(720, 225),
    c = clouds.getContext('2d');
  if (!c) return;
  const pixels = c.createImageData(720, 225);
  /** @param {number} x @param {number} y @param {number} scale */
  function noise(x, y, scale) {
    const i = Math.floor(x),
      j = Math.floor(y),
      a = x - i,
      b = y - j;
    const u = a * a * (3 - 2 * a),
      v = b * b * (3 - 2 * b);
    const r = (i + 1) % scale;
    return (
      ((1 - u) * random(i + 1001 * j) + u * random(r + 1001 * j)) * (1 - v) +
      ((1 - u) * random(i + 1001 * (j + 1)) + u * random(r + 1001 * (j + 1))) * v
    );
  }
  for (let i = 0; i < 720 * 225; i++) {
    const u = (i % 720) / 720,
      v = Math.floor(i / 720) / 225;
    let n = 0;
    for (let k = 1; k <= 64; k *= 2) n += noise(u * k * 6, v * k * 3, k * 6) / Math.pow(k, 0.82);
    const a = clamp((n - 1.008) * 1.88) * Math.pow(Math.sin(v * Math.PI), 2);
    pixels.data.set([255, 247, 239, Math.round(210 * a)], i * 4);
  }
  c.putImageData(pixels, 0, 0);
  return clouds;
}
/** @type {ReturnType<typeof weather>} */
let clouds;
/** @param {string} a @param {string} b @param {number} u */
function mix(a, b, u) {
  let color = '#';
  for (const i of [1, 3, 5]) {
    const x = parseInt(a.slice(i, i + 2), 16),
      y = parseInt(b.slice(i, i + 2), 16);
    color += Math.round(x + (y - x) * u)
      .toString(16)
      .padStart(2, '0');
  }
  return color;
}
export function landscape() {
  let tall = false;
  /** @type {HTMLCanvasElement|undefined} */
  let land;
  /** @type {HTMLCanvasElement|undefined} */
  let base;
  let grade = '';
  /** @param {Brush} c @param {number} w @param {number} h @param {number} t @param {Clock} clock @param {boolean} organic */
  return (c, w, h, t, clock, organic) => {
    const portrait = w < h * 0.94;
    const image = document.getElementById(portrait ? 'art-day-tall' : 'art-day');
    if (image instanceof HTMLImageElement && !image.src && image.dataset.src)
      image.src = image.dataset.src;
    if (!(image instanceof HTMLImageElement) || !image.naturalWidth) return;
    if (!land || tall !== portrait) {
      tall = portrait;
      land = separate(image, tall);
      grade = '';
    }
    if (!land) return;
    const { sun, moon, daylight } = clock;
    const day = clamp((sun.elevation - 1) / 23),
      dusk = clamp((sun.elevation + 14) / 15);
    const warmth = dusk * (1 - day);
    const moonlight = clock.illumination * clamp(moon.up * 2);
    const key = [
      w,
      h,
      Math.round(day * 140),
      Math.round(dusk * 140),
      Math.round(moonlight * 16),
      Math.round(sun.x * 100)
    ].join();
    if (key !== grade || !base) {
      grade = key;
      base = surface(w, h);
      const b = base.getContext('2d');
      if (!b) return;
      b.drawImage(land, 0, 0, w, h);
      // Grade the terrain separately from the sky while preserving its alpha.
      b.globalCompositeOperation = 'source-atop';
      b.fillStyle = 'rgba(2,12,36,' + (0.798 - moonlight * 0.106) * (1 - daylight) + ')';
      b.fillRect(0, 0, w, h);
      const shade = b.createRadialGradient(
        w * sun.x,
        h * sun.y,
        0,
        w * sun.x,
        h * sun.y,
        Math.max(w, h) * 0.86
      );
      shade.addColorStop(0, 'rgba(22,36,82,' + (0.07 + 0.19 * warmth) + ')');
      shade.addColorStop(0.56, 'rgba(251,151,80,' + 0.13 * warmth + ')');
      shade.addColorStop(1, 'rgba(8,17,54,' + (0.16 + 0.19 * warmth) + ')');
      b.fillStyle = shade;
      b.fillRect(0, 0, w, h);
      const lake = b.createLinearGradient(0, 0.748 * h, 0, h);
      lake.addColorStop(0, 'rgba(43,124,189,' + 0.09 * (1 - day) + ')');
      lake.addColorStop(1, '#000611a3');
      b.fillStyle = lake;
      b.fillRect(0, h * 0.75, w, h * 0.25);
      if (day < 0.98) {
        b.globalAlpha = 1 - day;
        for (const [x, y] of tall
          ? [
              [0.045, 0.735],
              [0.084, 0.747],
              [0.122, 0.757]
            ]
          : [
              [0.078, 0.65],
              [0.143, 0.691],
              [0.185, 0.733]
            ]) {
          glow(b, w * x, h * y, Math.min(w, h) * 0.039, '#ff803eac');
          glow(b, w * x, h * y, Math.min(w, h) * 0.01, '#fff2af');
        }
      }
    }
    c.save();
    const air = c.createLinearGradient(0, 0, 0, h * 0.75);
    for (const [v, a, b, d] of /** @type {const} */ ([
      [0, '#010310', '#0d1d46', '#042c71'],
      [0.49, '#071530', '#664e88', '#167cc4'],
      [0.79, '#183052', '#ee836e', '#56c1e2'],
      [1, '#3c4966', '#ffdf8f', '#fff4d8']
    ])) {
      air.addColorStop(v, mix(mix(a, b, dusk), d, day));
    }
    c.fillStyle = air;
    c.fillRect(0, 0, w, h);
    skyDome(c, clock, w, h, t);
    if (sun.elevation > -15) {
      const sx = w * sun.x,
        sy = h * sun.y,
        unit = Math.min(w, h);
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = dusk;
      glow(c, sx, sy, unit * (0.49 + 0.36 * warmth), day > 0.97 ? '#ffefb936' : '#ff824d55');
      c.globalAlpha = clamp((sun.elevation + 2) / 6);
      glow(c, sx, sy, unit * 0.155, '#ffbc65da');
      glow(c, sx, sy, unit * 0.047, '#ffffe7');
      c.fillStyle = '#fffef4';
      c.beginPath();
      c.arc(sx, sy, unit * 0.019, 0, 2 * Math.PI);
      c.fill();
      c.globalCompositeOperation = 'source-over';
    }
    clouds ??= weather();
    if (clouds) {
      for (let i = 0; i < 2; i++) {
        const span = Math.max(w, h * 1.12) * (i ? 1.3 : 1.7),
          shift = ((organic ? t : 0) * (i ? 2.7 : 4.2) + span * 0.32) % span;
        c.globalAlpha = (i ? 0.4 : 0.49) * (0.08 + daylight * 0.79 + warmth * 0.35);
        for (const left of [shift - span, shift])
          c.drawImage(clouds, left, h * (i ? 0.37 : 0.026), span, h * (i ? 0.325 : 0.56));
      }
    }
    c.globalAlpha = 1;
    // Retain the high wisps of the original daylight photo beneath the moving clouds.
    if (day > 0) {
      c.globalAlpha = day * 0.13;
      c.drawImage(image, 0, 0, w, h);
      c.globalAlpha = 1;
    }
    c.drawImage(base, 0, 0);
    // Forward scattering around the low sun extends past the ridge.
    if (sun.elevation > -12 && sun.elevation < 30) {
      c.globalCompositeOperation = 'screen';
      c.globalAlpha = clamp((sun.elevation + 12) / 9) * clamp((30 - sun.elevation) / 15);
      glow(c, w * sun.x, h * sun.y, h * 0.38, '#ff6b295e');
      glow(c, w * sun.x, h * sun.y, h * 0.114, '#ff98249e');
      c.globalAlpha *= clamp((sun.elevation - 2) / 4);
      glow(c, w * sun.x, h * sun.y, h * 0.048, '#fffad1c9');
    }
    c.restore();
  };
}
