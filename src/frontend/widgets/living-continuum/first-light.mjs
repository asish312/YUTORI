/** @typedef {CanvasRenderingContext2D} Brush */
const turn = 2 * Math.PI;

/** Deterministic scatter keeps the dust in place across resizes and redraws.
 * @param {number} n */
export function scatter(n) {
  const f = Math.sin(73.17 * n + 17.83) * 19131.39;
  return f - Math.floor(f);
}

/** @param {Brush} c @param {number} x @param {number} y @param {number} r @param {string} color */
export function disc(c, x, y, r, color) {
  c.beginPath();
  c.arc(x, y, r, 0, turn);
  c.fillStyle = color;
  c.fill();
}

/** @param {Brush} c @param {number} x @param {number} y @param {number} rx @param {number} ry @param {string} color */
export function halo(c, x, y, rx, ry, color) {
  c.save();
  c.translate(x, y);
  c.scale(rx, ry);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, color);
  g.addColorStop(1, color.startsWith('#') ? color.slice(0, 7) + '00' : 'transparent');
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}
