// Opt-in storyboard for the public sandbox. Use the map's own scene clock,
// world coordinates and texture renderer throughout the flight.
function cinematicEntry(button, dialog, still, finish) {
  const controls = [...dialog.querySelectorAll('#space, header, footer, #fact')];
  const layer = buffer(1);
  const bloomMap = buffer(1);
  const soft = bloomMap.getContext('2d');
  layer.setAttribute('aria-hidden', 'true');
  const c = layer.getContext('2d');
  const valley = new Image();
  valley.src = 'assets/valley.webp';
  const rng = random(658);
  const palette = [
    '255,184,104',
    '166,205,255',
    '245,204,159',
    '194,157,241',
    '137,179,242',
    '255,218,169'
  ];
  const strands = Array.from({ length: 312 }, (_, i) => ({
    arm: i % 6,
    phase: rng() * TAU,
    shift: (rng() + rng() + rng() - 1.5) * 0.21,
    height: rng() - 0.5,
    brightness: rng() ** 3,
    width: rng() ** 3
  }));
  const dust = Array.from({ length: 5200 }, (_, i) => ({
    path: strands[i % strands.length],
    r: rng(),
    size: rng() ** 4,
    offset: (rng() - 0.5) * rng(),
    speed: 0.68 + 0.55 * rng()
  }));
  const lights = palette.map((rgb) => {
    const tile = buffer(24),
      ctx = tile.getContext('2d');
    halo(ctx, 12, 12, 12, rgb, 0.58);
    halo(ctx, 12, 12, 4, rgb);
    disc(ctx, 12, 12, 1.6, '#fff4da');
    return tile;
  });
  let age = 0,
    active = false;
  function start() {
    if (still() || !c || !soft) return finish();
    active = true;
    button.before(layer);
    dialog.setAttribute('data-diving', '');
    for (const node of controls) node.inert = true;
    button.hidden = false;
    button.textContent = 'Skip';
    button.onclick = finish;
    refresh();
  }
  function stop() {
    active = false;
    layer.remove();
    layer.width = layer.height = bloomMap.width = bloomMap.height = 1;
    button.hidden = true;
    dialog.style.opacity = '';
    dialog.removeAttribute('data-diving');
    document.body.style.removeProperty('--entry-copy');
    for (const node of controls) node.inert = false;
    get('#stardust').style.opacity = '';
  }
  function advance(dt) {
    if (!active) return false;
    age += dt;
    if (still() || age >= 30) {
      finish();
      return true;
    }
    if (age >= 28.4) {
      document.body.style.setProperty('--entry-copy', String(ease((age - 29.48) / 0.52)));
      revealToday();
      dialog.style.opacity = String(1 - ease((age - 28.5) / 1.1));
    }
    return false;
  }
  function compose(model, w, h, low) {
    const q = Math.min(low ? 0.77 : 1, Math.sqrt(1450000 / (w * h)));
    if (layer.width !== Math.round(w * q) || layer.height !== Math.round(h * q)) {
      layer.width = Math.round(w * q);
      layer.height = Math.round(h * q);
      bloomMap.width = Math.max(1, Math.round(w / 10));
      bloomMap.height = Math.max(1, Math.round(h / 10));
    }
    c.setTransform(q, 0, 0, q, 0, 0);
    c.clearRect(0, 0, w, h);
    const u = model.u,
      t = age;
    const bloom = ease((t - 3) / 11),
      fall = ease((t - 14) / 10),
      end = ease((t - 21) / 4);
    const x = w * 0.5 + Math.min(w * 0.257, u * 0.41) * (1 - 0.62 * fall - 0.28 * end),
      y = h * (0.49 - 0.04 * fall);
    const span = u * (0.22 + 0.92 * bloom + 0.28 * end);
    const core = u * (0.019 + 0.012 * bloom + 0.018 * fall) * (1 - end * 0.8);
    const turn = t * 0.086 + fall * 1.6 + end * 1.5;
    const tilt = 0.8 - 0.29 * fall;
    const sky = get('#stardust');
    sky.style.opacity = String(1 - ease(t / 4));
    if (t < 4) stardust(performance.now(), w, h);
    // Depth and perspective vary along each stream. Preserve the local
    // coordinates of each textured planet until its orbit starts decaying.
    const bodies = [...model.bodies, model.moon, ...model.satellites];
    for (const [i, p] of bodies.entries()) {
      const k = i === 0 ? ease((t - 19.6) / 5.2) : ease((t - 14.4 - (i % 5) * 0.76) / 7.9);
      if (!k) continue;
      const dx = p.x - x,
        dy = (p.y - y) / tilt,
        a = -k * (i === 0 ? 0.78 : 1.75);
      p.x = x + (dx * cos(a) - dy * sin(a)) * (1 - k);
      p.y = y + (dy * cos(a) + dx * sin(a)) * tilt * (1 - k);
      p.r *= 1 - 0.995 * (i === 0 ? k * k : k);
      if (i !== 0 && k > 0.18) {
        const sun = bodies[0];
        const gap = Math.hypot(p.x - sun.x, p.y - sun.y) - sun.r;
        p.r = Math.max(0.1, Math.min(p.r, Math.max(0, gap) * 0.93));
      }
      if (p.button) {
        p.button.style.left = p.x + 'px';
        p.button.style.top = p.y + 'px';
        p.button.style.setProperty('--d', 2 * p.r + 'px');
        p.button.style.opacity = String(1 - ease((k - 0.74) / 0.25));
      }
    }
    c.save();
    c.translate(x, y);
    const opacity = ease(t / 3.6) * (1 - ease((t - 23.2) / 2.6));
    c.globalAlpha = opacity;
    halo(c, 0, 0, core * 4, '219,196,255', 0.65);
    c.globalCompositeOperation = 'lighter';
    // Filaments and grains use the same winding law. Fine structure varies
    // along the flow, keeping the streams irregular as the pitch tightens.
    function point(path, r, jitter) {
      const wave = path.phase + r * 10 + t * 0.42;
      const a =
        (path.arm * TAU) / 6 +
        0.18 * sin(path.arm * 8.3) +
        turn +
        path.shift +
        1.58 * Math.log(0.024 + r) +
        0.088 * sin(wave) +
        0.029 * sin(wave * 3 + path.arm) +
        0.19 * sin(6 * r + path.arm) +
        jitter;
      const d = core + r * span;
      const v = d * sin(a);
      const z = v * sqrt(1 - tilt * tilt) + d * path.height * 0.19;
      const scale = 1 / (1 - z / (4 * u));
      const px = d * cos(a) * scale,
        py = (v * tilt + d * path.height * 0.08 * sin(wave)) * scale;
      return [px + 0.19 * py, py - 0.19 * px, z];
    }
    const step = low ? 2 : 1;
    for (let i = 0; i < strands.length; i += step) {
      const path = strands[i / step];
      const color = palette[path.arm];
      c.strokeStyle = 'rgb(' + color + ')';
      c.beginPath();
      for (let j = 0; j <= 90; j++) {
        const [a, b] = point(path, (j / 90) ** 2, 0);
        c.lineTo(a, b);
      }
      const energy = 0.68 + 0.32 * sin(path.phase + t * 0.53);
      c.globalAlpha =
        opacity *
        energy *
        (0.034 + 0.14 * path.brightness) *
        (low ? 1.9 : 1) *
        (0.68 + 1.1 * bloom);
      c.lineWidth = (0.36 + path.width * 1.6) * (u / 790);
      c.stroke();
      if (i % 4 === 0) {
        c.lineWidth = u * (0.005 + 0.031 * path.width);
        c.globalAlpha *= 0.195;
        c.stroke();
      }
    }
    for (let i = 0; i < (low ? 2400 : dust.length); i++) {
      const g = dust[i];
      const f = (g.r + 10 - (t * 0.031 + fall * 0.31 + end * 0.73) * g.speed) % 1;
      const [a, b, z] = point(g.path, f ** 1.4, g.offset * 0.89);
      if (x + a < 0 || x + a > w || y + b < 0 || y + b > h) continue;
      const size = (1.9 + g.size * 5.2) * (0.94 + (0.28 * z) / u);
      c.globalAlpha = opacity * (0.29 + 0.67 * g.size) * ease(f * 13) * ease((1 - f) * 6);
      c.drawImage(lights[g.path.arm], a - size, b - size, size * 2, size * 2);
    }
    // A low-resolution copy scatters filament light across neighbouring pixels.
    soft.clearRect(0, 0, bloomMap.width, bloomMap.height);
    soft.drawImage(layer, 0, 0, bloomMap.width, bloomMap.height);
    c.globalAlpha = 0.55;
    c.drawImage(bloomMap, -x, -y, w, h);
    // Scatter the dust light into a diffuse veil around the high-energy centre.
    c.globalAlpha = opacity * (0.2 + 0.53 * bloom);
    halo(c, 0, 0, core * 6, '255,191,127', 0.6);
    c.globalAlpha = opacity * (1 - ease((t - 19.6) / 1.7));
    c.globalCompositeOperation = 'source-over';
    disc(c, 0, 0, core * 0.82, '#140f20');
    // The back of the flow passes behind the planets.
    c.globalCompositeOperation = 'destination-out';
    for (const p of bodies) {
      c.globalAlpha = p === model.bodies[0] ? 0.94 - 0.67 * fall : 0.76;
      disc(c, p.x - x, p.y - y, p.r, 'black');
    }
    c.restore();
    if (t > 22.8 && valley.naturalWidth) {
      const reveal = ease((t - 22.8) / 2.7);
      const scale = Math.max(w / valley.width, h / valley.height);
      const dw = valley.width * scale,
        dh = valley.height * scale;
      c.save();
      c.globalAlpha = reveal;
      c.drawImage(valley, (w - dw) * 0.59, (h - dh) * 0.5, dw, dh);
      c.globalCompositeOperation = 'lighter';
      const sx = (w - dw) * 0.59 + dw * 0.704,
        sy = (h - dh) * 0.5 + dh * 0.358;
      c.globalAlpha = reveal * 0.46;
      halo(c, sx, sy, u * 0.34, '255,207,121', 0.6 + 0.15 * sin(t));
      // Short falling spray and wind-borne mist at the left cascade.
      const lipX = (w - dw) * 0.59 + dw * 0.143,
        lipY = (h - dh) * 0.5 + dh * 0.663;
      if (lipX > -dw * 0.1)
        for (let i = 0; i < 350; i++) {
          const g = dust[i],
            f = (g.r + t * 0.61 * g.speed) % 1;
          const dx = lipX + dw * (g.offset * 0.047 + 0.037 * f);
          const dy = lipY + dh * 0.27 * f * f;
          c.globalAlpha = reveal * 0.29 * sin(Math.PI * f);
          c.drawImage(lights[1], dx, dy, dw * 0.0025, dh * (0.005 + 0.034 * f));
        }
      for (let i = 0; i < 170; i++) {
        const g = dust[i],
          d = ((1 + g.size * 6) * u) / 780;
        c.globalAlpha = reveal * (0.3 + 0.26 * sin(g.r * 80 + t));
        c.drawImage(
          lights[0],
          w * g.r + sin(t + g.speed * 60) * 12,
          h * ((g.path.brightness + 3 - t * 0.012 * g.speed) % 1),
          2 * d,
          2 * d
        );
      }
      c.restore();
    }
  }
  return { start, stop, advance, compose, diving: () => active, dive: finish, progress: () => 0 };
}
