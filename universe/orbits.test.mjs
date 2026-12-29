import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
const { phases, layout, captions, nightLights, lunarLight, ringShadow } = new Function(
  read('surfaces.js') +
    read('orbits.js') +
    ';return {phases,layout,captions,nightLights,lunarLight,ringShadow}'
)();
const before = phases(0, 0, false),
  after = phases(60, 0, false);
assert.ok(Math.abs((after[0] - before[0]) / (after[1] - before[1]) - 1.7) < 1e-9);
assert.equal(nightLights(255, 0, 0), 0);
assert.ok(nightLights(200, -0.5, 0) > 0);
assert.ok(ringShadow(-1.5, 0, 0.91, 0) > ringShadow(1.5, 0, 0.91, 0));
let count = 0;
for (const [w, h, inset = 6] of [
  [1440, 810],
  [390, 844],
  [390, 844, 34],
  [1024, 1024],
  [320, 568],
  [820, 390],
  [720, 800],
  [2560, 900],
  [360, 740],
  [768, 1024],
  [1920, 1080],
  [480, 320],
  [320, 500],
  [375, 667, 34],
  [568, 320, 21],
  [1280, 720]
]) {
  let mx = 0;
  function mark(key, { i, j }) {
    throw Error(JSON.stringify({ w, h, inset, key, i, j }));
  }
  const widths = w > 1100 ? [107, 198, 102] : [82, 139, 82];
  const ui = {
    footer: { x: h < 500 ? w * 0.03 + 45.5 : w / 2, y: h - inset - 22, w: 91, h: 44 },
    header: { x: w * 0.97 - 69, y: 31, w: 138, h: 44 }
  };
  const overlaps = (l, o, offset = 0) =>
    Math.abs(l.y - o.y) < (l.h + o.h) / 2 - offset &&
    Math.abs(l.x - o.x) < (l.w + o.w) / 2 - offset;
  for (let i = 0; i < 120; i++)
    for (let j = 0; j < 38; j++) {
      const a = (i * Math.PI) / 60,
        b = (j * Math.PI) / 19,
        c = ((i * 7 + j * 12) * Math.PI) / 55;
      const { bodies: p, moon } = layout(w, h, b, a, c, h - inset - 44);
      const [lx, ly] = lunarLight(a, Math.PI / 2);
      assert.ok(lx * Math.cos(a) + ly * Math.sin(a) > 0.999);
      for (const [k, planet] of p.entries()) {
        const { x, y, r } = planet;
        assert.ok(
          Math.min(x, w - x) > r * (k === 2 ? 2.28 : 1) &&
            Math.min(y, h - y) > r * (k === 2 ? 1.1 : 1)
        );
        for (const other of p.slice(0, k))
          assert.ok(Math.hypot(x - other.x, y - other.y) > r + other.r);
      }
      const labels = captions(w, h, p, widths, moon, ui);
      count++;
      const info = { i, j, l: labels, p, moon };
      for (const body of p)
        if (Math.hypot(moon.x - body.x, moon.y - body.y) < moon.r + body.r) mark('moon', info);
      for (let k = 0; k < 3; k++) {
        const { x, y, r } = p[k],
          l = labels[k];
        if (k === 2) mx = Math.max(mx, Math.round(Math.hypot(l.x - x, l.y - y) - r));
        if (overlaps(l, ui.footer)) mark('footer', info);
        if (overlaps(l, ui.header, 5)) mark('header', info);
        if (overlaps({ ...p[k], w: 40, h: 40 }, ui.footer)) mark('bodyfooter', info);
        for (let n = 0; n < k; n++) if (overlaps(l, labels[n], 12)) mark('lbl', info);
        for (const body of [...p, moon])
          if (
            Math.hypot(
              Math.max(0, Math.abs(body.x - l.x) - l.w / 2 + 6),
              Math.max(0, Math.abs(body.y - l.y) - 11)
            ) < body.r
          )
            mark('body', info);
      }
    }
  assert.ok(mx < 105);
}
console.log('Orbit checks passed for', count, 'positions');
