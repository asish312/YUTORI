// User rotation is shared. Only the simulation clock changes the separation.
function phases(seconds, rotation, portrait) {
  const start = (portrait ? -1.24 : -0.078) + rotation;
  const travel = seconds * 0.021;
  return [start + Math.PI - travel * 1.7, start - travel, 3.18 + seconds * 0.147 + rotation * 0.48];
}
function layout(w, h, earthAngle, finoraAngle, lunarAngle, footerTop = h - 50) {
  const u = Math.min(w, h),
    cx = w / 2,
    cy = h / 2,
    tilt = ((h < 500 ? 0.26 : -0.23) * u) / Math.max(w, h);
  // Reserve clearance for the controls and the projected extent of the tilted orbit.
  const ax = w * 0.245,
    ay = h * 0.245,
    outerX = w * 0.38,
    limit = h < 500 ? h * 0.338 : Math.max(h * 0.322, footerTop - cy - Math.max(26, u * 0.084)),
    outerY = Math.min(h * 0.371, sqrt(limit ** 2 - (outerX * sin(tilt)) ** 2) / cos(tilt));
  const orbit = (rx, ry, phase) => {
    const dx = rx * Math.cos(phase),
      dy = ry * Math.sin(phase);
    return {
      x: cx + dx * Math.cos(tilt) - dy * Math.sin(tilt),
      y: cy + dx * Math.sin(tilt) + dy * Math.cos(tilt)
    };
  };
  const e = orbit(ax, ay, earthAngle),
    f = orbit(outerX, outerY, finoraAngle);
  const distance = Math.hypot(e.x - cx, e.y - cy);
  let radius = Math.min(0.104 * u, (distance - 0.1 * u) * 0.46);
  let ring = Math.min(
    u * 0.078,
    (Math.min(f.x, w - f.x) - 3) / 2.28,
    (Math.min(f.y, h - f.y) - 3) / 1.1
  );
  const mx = 1.48 * cos(lunarAngle),
    my = 1.34 * sin(lunarAngle);
  // Perspective at conjunction. Keep the Moon and projected rings on opposite
  // sides of a separating line, without changing either planet's angular speed.
  const apart = Math.hypot(f.x - e.x, f.y - e.y);
  const dx = (f.x - e.x) / apart,
    dy = (f.y - e.y) / apart;
  const earthExtent = Math.max(1, mx * dx + my * dy + 0.19);
  const along = Math.min(1, Math.abs(dx * cos(0.36) - dy * sin(0.36)) + 0.045);
  const ringExtent = Math.max(1, 2.28 * sqrt(0.285 ** 2 + (1 - 0.285 ** 2) * along ** 2));
  const scale = Math.min(1, (apart - 3) / (radius * earthExtent + ring * ringExtent));
  radius *= scale;
  ring *= scale;
  const moon = { x: e.x + radius * mx, y: e.y + radius * my, r: radius * 0.19 };
  const sun = Math.min(0.127 * u, Math.hypot(moon.x - cx, moon.y - cy) - moon.r - 0.009 * u);
  const bodies = [
    { x: cx, y: cy, r: sun },
    { ...e, r: radius },
    { ...f, r: ring }
  ];
  return { bodies, moon, ax, ay, outerX, outerY, tilt, u };
}

// Mean synodic phase, measured from the January 2000 new Moon.
function moonPhase(ms) {
  const age = (ms - Date.UTC(2000, 0, 6, 18, 14)) / (29.530588853 * 86400000);
  return (age - Math.floor(age)) * 2 * Math.PI;
}

function captions(w, h, bodies, widths, moon, { header, footer, extras = [] }) {
  const placed = [];
  const controls = [header, footer, ...extras, { ...moon, w: 36, h: 36 }];
  const f = bodies[2];
  // Sample the silhouette of the tilted rings as a row of overlapping discs.
  const ice = Array.from({ length: 9 }, (_, j) => {
    const a = (j - 4) * 0.55;
    return {
      x: f.x + a * 0.936 * f.r,
      y: f.y - a * 0.352 * f.r,
      r: f.r * (0.67 * sqrt(1 - (a / 2.28) ** 2) + 0.09)
    };
  });
  for (const index of [2, 1, 0]) {
    const p = bodies[index],
      width = widths[index];
    const dy = Math.max(23, p.r * (index === 2 ? 1.1 : 1)) + 24;
    const dx = Math.max(22, p.r * (index === 2 ? 2.18 : 1)) + width / 2 + 5;
    let best,
      score = Infinity;
    function consider(left, top) {
      const x = clamp(left, width / 2 + 3, w - width / 2 - 3);
      // Clamp the full touch target above the measured navigation safe area.
      const overFooter = Math.abs(x - footer.x) < (width + footer.w) / 2 + 5;
      const bottom = overFooter ? footer.y - footer.h / 2 - 28 : h - 23;
      const y = clamp(top, 23, bottom);
      const gap = (b) =>
        Math.hypot(Math.max(0, Math.abs(x - b.x) - width / 2), Math.max(0, Math.abs(y - b.y) - 22));
      let cost = Math.hypot(x - p.x, y - p.y) + Math.abs(x - p.x) * 0.24 + (y < p.y ? 5 : 0);
      if (index !== 0) {
        const radial =
          ((x - p.x) * (p.x - w / 2) + (y - p.y) * (p.y - h / 2)) /
          Math.max(1, Math.hypot(x - p.x, y - p.y) * Math.hypot(p.x - w / 2, p.y - h / 2));
        cost += (1 - radial) * 11;
      }
      if (cost >= score) return;
      for (const b of controls) {
        const ox = (width + b.w) / 2 - Math.abs(x - b.x),
          oy = (44 + b.h) / 2 - Math.abs(y - b.y);
        if (ox > 0 && oy > 0) cost += 5000 + ox * oy * 10;
      }
      for (const b of bodies) {
        const distance = gap(b);
        cost += Math.max(0, Math.max(22, b.r) + 2 - distance) * 80;
        if (distance < b.r - 7) cost += 1e6;
      }
      if (Math.abs(f.x - x) < width / 2 + 2.3 * f.r && Math.abs(f.y - y) < 22 + 1.1 * f.r)
        for (const b of ice) cost += Math.max(0, b.r - gap(b)) * 16;
      if (cost < score) {
        score = cost;
        best = { x, y, w: width, h: 44 };
      }
    }
    if (index !== 0) {
      const a = Math.atan2(p.y - h / 2, p.x - w / 2);
      const d = p.r + Math.min((width / 2 + 10) / Math.abs(cos(a)), 34 / Math.abs(sin(a)));
      consider(p.x + cos(a) * d, p.y + sin(a) * d);
    }
    consider(p.x, p.y + dy);
    consider(p.x, p.y - dy);
    if (score > dy + 26) {
      // Slide the caption along the limb before resorting to lateral placement.
      for (const sign of [-1, 1]) {
        for (const offset of [0.28, 0.55, 0.82, 1]) {
          consider(p.x + sign * dx * offset, p.y + dy);
          consider(p.x + sign * dx * offset, p.y - dy);
        }
        consider(p.x + sign * dx, p.y);
      }
    }
    if (score > dx + dy) {
      // Only crowded conjunctions need this more detailed search.
      for (let step = 0; step < 24; step++) {
        const a = (step * TAU) / 24;
        for (const pad of [0, 18, 36, 54, 72, 90])
          consider(p.x + cos(a) * (dx + pad), p.y + sin(a) * (dy + pad));
      }
    }
    placed[index] = best;
    controls.push(best);
  }
  return placed;
}
