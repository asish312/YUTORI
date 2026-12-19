// A small night flight. Each insect follows its own elliptical route between
// blossoms and water. Project the wing bases from body space after banking.
const { sin, cos } = Math;
const wings = [
  'M0 -3 C4 -6 15 -16 20 -13 C21 -8 17 -3 13 0 Q8 3 0 1Z',
  'M0 0 Q10 -4 14 1 C16 7 10 10 8 9 Q7 9 6 12 Q5 7 3 7 Z'
];
/** @type {Path2D[]} */
let outlines;
/** @param {CanvasRenderingContext2D} c @param {number} w @param {number} h @param {number} time */
export function flight(c, w, h, time) {
  outlines ??= wings.map((d) => new Path2D(d));
  for (let i = 0; i < 3; i++) {
    const t = time * (1 + i * 0.13) + i * 3.74;
    const a = 0.32 * t,
      depth = 0.5 + 0.5 * cos(a + 0.6);
    const x = w * (0.485 + 0.226 * sin(a) + 0.039 * cos(t * 1.57) + 0.015 * sin(t * 2.76));
    const y = h * (0.565 + 0.207 * cos(a - 0.5) + 0.045 * sin(t * 1.64) + 0.013 * sin(t * 3.4));
    const size = Math.min(w * 0.0021, h * 0.00145) * (0.34 + 0.67 * depth * depth) * (1 - 0.17 * i);
    const turn = 0.99 * cos(a) + 0.48 * sin(t * 0.93);
    const bank = 0.37 * sin(t * 1.37);
    const beat = t * 25 + 1.8 * sin(t * 2.8);
    const amplitude = 0.68 + 0.32 * sin(t * 1.79);
    const pitch = 0.83 + 0.31 * cos(t * 1.21);
    const light = 0.18 + 0.66 * depth;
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
        paint.addColorStop(0.36, i === 1 ? '#8837ae' : '#147fcb');
        paint.addColorStop(0.66, i === 1 ? '#ffb2fa' : '#96f8ff');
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
