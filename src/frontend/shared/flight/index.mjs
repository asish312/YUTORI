// A small night flight. Each insect follows its own elliptical route between
// blossoms and water. Project the wing bases from body space after banking.
const { sin, cos } = Math;
const wings = [
  'M0 -3 C4 -6 15 -16 20 -13 C21 -8 17 -3 13 0 Q8 3 0 1Z',
  'M0 0 Q10 -4 14 1 C16 7 10 10 8 9 Q7 9 6 12 Q5 7 3 7 Z'
];
/** @type {Path2D[]} */
let outlines;
let cx = 0.5,
  cy = 0.49,
  last = 0;
/** @param {CanvasRenderingContext2D} c @param {number} x @param {number} y @param {number} r @param {number} angle */
export function blossom(c, x, y, r, angle) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(r, r * (0.7 + 0.25 * sin(angle)));
  c.fillStyle = '#ffcbaf';
  for (let k = 0; k < 5; k++) {
    c.rotate((2 * Math.PI) / 5);
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(-0.52, -0.42, -0.29, -1.17, 0, -0.91);
    c.bezierCurveTo(0.29, -1.17, 0.52, -0.42, 0, 0);
    c.fill();
  }
  c.beginPath();
  c.arc(0, 0, 0.23, 0, 2 * Math.PI);
  c.fillStyle = '#fff4b3';
  c.fill();
  c.restore();
}
/** @param {CanvasRenderingContext2D} c @param {number} w @param {number} h @param {number} time */
export function flight(c, w, h, time) {
  // The same wingbeats, blossoms and fireflies survive route changes.
  // Interpolate the destination, retaining the current position on rapid turns.
  const prefs = document.documentElement.dataset;
  const route = prefs.route || 'today';
  const narrow = w < 950;
  const target =
    route === 'journal'
      ? narrow
        ? [0.5, 0.24]
        : [0.69, 0.33]
      : route === 'today'
        ? [0.5, 0.49]
        : route === 'life'
          ? [0.78, 0.4]
          : route === 'rhythm'
            ? [0.19, 0.32]
            : route === 'journey'
              ? [0.65, 0.27]
              : [0.84, 0.22];
  const dt = Math.max(0, Math.min(0.12, time - last));
  last = time;
  const ease = 1 - Math.exp(-dt * 1.9);
  cx += (target[0] - cx) * ease;
  cy += (target[1] - cy) * ease;
  const home = route === 'today',
    garden = route === 'journal';
  const radius = Math.min(w * 0.37, h * 0.28);
  const intensity = home || garden ? 1 : 0.54;
  const count = prefs.particles === 'soft' || prefs.quality === 'economy' ? 8 : 17;
  c.save();
  for (let i = 0; i < count; i++) {
    const u = (i * 0.618 + time * (0.055 + (i % 4) * 0.006)) % 1;
    const angle = i * 2.4 + time * 0.24;
    const r = radius * (0.9 + 0.64 * u);
    const x = cx * w + r * cos(angle) + 9 * sin(time + i);
    const y = cy * h + 0.68 * r * sin(angle) + 14 * cos(time * 1.3 + i);
    c.globalAlpha = intensity * sin(u * Math.PI) * (0.56 + 0.35 * sin(time * 2.1 + i * 5));
    if (i % 4 === 0) {
      blossom(c, x, y, 4 + 2 * u, angle);
    } else {
      const light = c.createRadialGradient(x, y, 0, x, y, 11);
      light.addColorStop(0, '#fffbea');
      light.addColorStop(0.12, '#ffe694');
      light.addColorStop(0.3, '#ffbf434a');
      light.addColorStop(1, '#ffac2300');
      c.fillStyle = light;
      c.fillRect(x - 11, y - 11, 22, 22);
    }
  }
  c.restore();
  outlines ??= wings.map((d) => new Path2D(d));
  const colors = prefs.wings?.split(',') || ['#64dfff', '#ed93ff', '#ffb14c'];
  for (let i = 0; i < 3; i++) {
    const color = colors[i] || '#64dfff';
    const t = time * (1 + i * 0.13) + i * 6.54;
    const a = 0.32 * t,
      depth = 0.5 + 0.5 * cos(a + 0.6);
    const x = w * cx + radius * (1.14 * sin(a) + 0.09 * cos(t * 1.57) + 0.035 * sin(t * 2.76));
    const y = h * cy + radius * (0.68 * cos(a) + 0.11 * sin(t * 1.64) + 0.032 * sin(t * 3.4));
    const size = (narrow ? 0.82 : 1.03) * (0.72 + 0.5 * depth) * (1 - 0.21 * i);
    const turn = 0.99 * cos(a) + 0.48 * sin(t * 0.93);
    const bank = 0.37 * sin(t * 1.37);
    const beat = t * 15 + 1.8 * sin(t * 2.8);
    const amplitude = 0.68 + 0.32 * sin(t * 1.79);
    const pitch = 0.83 + 0.31 * cos(t * 1.21);
    const light = intensity * (0.48 + 0.5 * depth);
    c.save();
    c.globalAlpha = light;
    c.globalCompositeOperation = 'source-over';
    c.translate(x, y + size * 1.6 * sin(beat));
    c.scale(size, size);
    c.rotate(turn);
    for (const side of [-1, 1]) {
      for (let part = 1; part >= 0; part--) {
        const flap = 0.45 + amplitude * sin(beat - part * 0.36) + side * bank;
        c.save();
        c.transform(side * cos(flap), -sin(flap) * sin(pitch), 0, cos(pitch), 0, 0);
        const glint = 0.5 + 0.5 * cos(flap * 2.6 + turn);
        const paint = c.createRadialGradient(3, 0, 0, 5, -2, 18);
        paint.addColorStop(0, '#111035');
        paint.addColorStop(0.36, color + 'a8');
        paint.addColorStop(0.66, color);
        paint.addColorStop(0.81, '#283574');
        paint.addColorStop(1, '#0a1023');
        c.globalAlpha = light * (0.54 + 0.46 * glint);
        c.fillStyle = paint;
        c.fill(outlines[part]);
        c.strokeStyle = '#deefff';
        c.lineWidth = 0.38;
        c.stroke(outlines[part]);
        c.clip(outlines[part]);
        c.strokeStyle = '#01052599';
        for (let n = 0; n < 8; n++) {
          c.beginPath();
          c.moveTo(0, -2);
          c.quadraticCurveTo(9, -4, 22 * cos(n * 0.34 - 1), 19 * sin(n * 0.34 - 1));
          c.stroke();
        }
        c.restore();
      }
    }
    c.fillStyle = '#19162e';
    c.beginPath();
    c.ellipse(0, 0, 1.05, 6, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#efe1bf';
    c.lineWidth = 0.45;
    c.beginPath();
    c.moveTo(-3, -9);
    c.lineTo(0, -4);
    c.lineTo(3, -9);
    c.stroke();
    c.restore();
  }
}
