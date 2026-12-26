import { glow, random } from './celestial.mjs';
/** @typedef {CanvasRenderingContext2D} Brush */

// Cache the ridges and atmospheric light. Only the trail and reflections move.
/** @type {HTMLCanvasElement|undefined} */
let plate;
let signature = '';
/** @param {Brush} c @param {number} w @param {number} h @param {number} horizon @param {boolean} night */
function valley(c, w, h, horizon, night) {
  const wash = c.createLinearGradient(0, 0, 0, h);
  wash.addColorStop(0, '#03081a');
  wash.addColorStop(0.45, '#0e1b39');
  wash.addColorStop(horizon / h - 0.055, night ? '#324b78' : '#845777');
  wash.addColorStop(horizon / h, night ? '#8597b3' : '#ec9c6d');
  wash.addColorStop(horizon / h + 0.042, '#223253');
  wash.addColorStop(1, '#030817');
  c.fillStyle = wash;
  c.fillRect(0, 0, w, h);
  glow(c, w * 0.5, horizon, h * 0.42, night ? '#97eeff68' : '#ffd4978c');
  glow(c, w * 0.5, horizon, h * 0.15, night ? '#b0f4ffcc' : '#ffe69ded');
  const tones = ['#51496b77', '#3e4263ad', '#272d4ee0', '#121f39', '#091328', '#050c1b'];
  for (let j = 0; j < tones.length; j++) {
    const ridge = new Path2D();
    ridge.moveTo(0, horizon);
    let roughness = 0;
    for (let x = 0; x <= w; x++) {
      const u = x / w,
        edge = Math.abs(2 * u - 1);
      roughness = roughness * 0.93 + random(9000 * j + x) - 0.5;
      const contour =
        0.22 +
        0.08 * Math.sin(13 * u + j * 2.1) +
        0.032 * Math.sin(51 * u + j) +
        0.015 * Math.cos(115 * u + 5 * j) -
        0.017 * j;
      const y =
        horizon -
        h * (Math.pow(edge, 1.4) * contour + (2 - j) * 0.023) -
        roughness * (1 + edge * 2);
      ridge.lineTo(x, Math.min(horizon, y));
    }
    ridge.lineTo(w, horizon);
    c.fillStyle = tones[j];
    c.fill(ridge);
    c.save();
    c.translate(0, 2 * horizon);
    c.scale(1, -1);
    c.globalAlpha = 0.46;
    c.fill(ridge);
    c.restore();
  }
  c.fillStyle = '#040a1aab';
  c.fillRect(0, horizon, w, 1);
}

/** @param {Brush} c @param {number} w @param {number} h @param {number} time @param {boolean} night @param {number} particles */
export function paintPassage(c, w, h, time, night, particles) {
  plate ??= document.createElement('canvas');
  const y = h * (w < 680 ? 0.785 : 0.74);
  const key = [w, h, night].join('/');
  if (key !== signature) {
    plate.width = w;
    plate.height = h;
    const ink = plate.getContext('2d');
    if (!ink) return;
    valley(ink, w, h, y, night);
    signature = key;
  }
  c.drawImage(plate, 0, 0);
  // Displace narrow bands, with wider ripples towards the viewer.
  for (let i = 0; i < 68; i++) {
    const z = i / 68,
      row = Math.floor(y + z * (h - y));
    const offset = (2 + z * 14) * Math.sin(2.2 * time + random(i) * 13);
    c.drawImage(plate, 0, row, w, 1 + (i % 3), offset, row, w, 1 + (i % 3));
  }
  c.save();
  c.globalCompositeOperation = 'lighter';
  const unit = Math.min(w, h);
  // Distant, drifting glints break the reflection into bands.
  c.fillStyle = night ? '#92edff' : '#ffbb83';
  for (let i = 0; i < 420; i++) {
    const z = random(i + 500) ** 1.7;
    const dx = (random(100 + i) - 0.5) * z;
    c.globalAlpha =
      (0.22 + 0.18 * Math.cos(i + time * 1.8)) * (1 - z) * Math.exp(-Math.abs(dx) * 9);
    c.fillRect(
      w * 0.5 + unit * dx,
      y + z * (h - y),
      1 + unit * z * 0.044 * random(77 + i),
      0.7 + z
    );
  }
  // A trail descends through the valley with four lights in Journey order.
  const point = /** @param {number} u */ (u) =>
    y - h * (0.075 + 0.095 * (2 * u - 1) ** 2 + 0.026 * Math.sin(u * 10 + time * 0.17));
  const colors = ['#76f7d4', '#ffc078', '#ffdeaa', '#91d8ff'];
  for (let j = 0; j < 3; j++) {
    c.strokeStyle = colors[j + 1];
    c.globalAlpha = j === 0 ? 0.68 : 0.24;
    c.lineWidth = j === 0 ? 1 : 0.7;
    c.beginPath();
    for (let x = 0; x <= w; x += 2) {
      const u = x / w;
      c.lineTo(x, point(u) + j * unit * 0.018 * Math.sin(u * 13 + time * 0.2));
    }
    c.stroke();
  }
  for (let i = 0; i < 4; i++) {
    const u = 0.17 + 0.22 * i,
      x = w * u,
      v = point(u);
    c.globalAlpha = 0.74 + 0.2 * Math.sin(time * 1.2 - i);
    glow(c, x, v, unit * 0.044, colors[i] + '55');
    glow(c, x, v, 9, colors[i]);
    c.fillStyle = '#fff5de';
    c.fillRect(x - 1, v - 6, 1.4, 12);
    c.fillRect(x - 5, v - 0.5, 10, 1);
  }
  for (let i = 0; i < particles * (w < 700 ? 530 : 1250); i++) {
    const u = (random(i + 7) + time * (0.009 + 0.012 * random(i + 25))) % 1;
    const dy = (random(44 + i) - 0.5) * unit * 0.19 * random(i) ** 3;
    c.globalAlpha = 0.33 + 0.3 * Math.sin(i + time * 1.4);
    c.fillStyle = colors[Math.floor(u * 4)];
    c.fillRect(u * w, point(u) + dy, 1 + random(i), 1.2);
  }
  c.restore();
}
