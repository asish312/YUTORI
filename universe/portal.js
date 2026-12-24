// Trace null geodesics in the same coordinates as scripts/trace-disk.py.
// Invert the rays once so each orbiting ember can follow its apparent path,
// including the far side of the disk bending up and over the shadow.
function gasOrbits(rng) {
  const critical = sqrt(27),
    step = Math.PI / 320;
  const rays = Array.from({ length: 321 }, () => new Float32Array(641));
  for (let j = 0; j <= 640; j++) {
    let u = 0,
      velocity = 1 / (critical + j * 0.05);
    for (let k = 1; k <= 320; k++) {
      velocity += (3 * u * u - u) * step;
      u += velocity * step;
      rays[k][j] = Math.max(0, u);
    }
  }
  const tracks = Array.from({ length: 80 }, (_, i) => {
    const r = 6.1 + 24 * (i / 80) ** 1.8;
    const points = new Float32Array(2 * 257);
    const tilt = 0.105 + (rng() - 0.5) * 0.027;
    for (let j = 0; j <= 256; j++) {
      const a = (j * TAU) / 256,
        x = cos(a),
        y = sin(a) * sin(tilt);
      const phi = Math.acos(sin(a) * cos(tilt));
      const row = rays[Math.round(phi / step)];
      let lo = 0,
        hi = 640;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (row[m] > 1 / r) lo = m;
        else hi = m;
      }
      const b =
        critical + 0.05 * (lo + clamp((row[lo] - 1 / r) / Math.max(1e-6, row[lo] - row[hi])));
      const length = b / (critical * Math.hypot(x, y));
      points[2 * j] = x * length;
      points[2 * j + 1] = y * length;
    }
    return { points, omega: 1.85 * (6 / r) ** 1.5, phase: rng() * TAU };
  });
  const embers = Array.from({ length: 1500 }, (_, i) => ({
    track: tracks[i % tracks.length],
    phase: TAU * rng(),
    size: 0.23 + 0.77 * rng() ** 3
  }));
  return (c, t, r, glow, amount, low) => {
    for (let i = 0; i < (low ? 630 : embers.length); i++) {
      const { track, phase, size } = embers[i];
      const a = phase + t * track.omega;
      const index = ((a % TAU) * 256) / TAU,
        k = Math.floor(index) * 2,
        f = index - k / 2;
      const p = track.points;
      const x = p[k] + (p[k + 2] - p[k]) * f,
        y = p[k + 1] + (p[k + 3] - p[k + 1]) * f;
      const heat = 0.55 + 0.37 * sin(3 * a + track.phase) + 0.08 * sin(8 * a + phase);
      const d = (0.9 + 0.022 * r) * (1 + 2.1 * size);
      c.globalAlpha = amount * heat * (0.12 + size * 0.38);
      c.drawImage(glow, r * x - d, r * y - d, 2 * d, 2 * d);
    }
  };
}

// Entry shares the orbit camera and scene clock. Canvas coordinates stay in
// world space even when the Sun collapses and the camera passes the shadow.
function entryPortal(button, dialog, still, finish) {
  const layer = dialog.querySelector('#infall');
  const disk = root.querySelector('#universe-accretion');
  const ctx = layer.getContext('2d');
  const system = dialog.querySelector('#space');
  const controls = [system, ...dialog.querySelectorAll('header, footer, #fact')];
  const duration = 6;
  let timer,
    remaining,
    elapsed,
    captured,
    active = false,
    grains,
    sprites,
    orbit;
  const diving = () => active && captured !== null;
  function stop() {
    clearInterval(timer);
    active = false;
    button.hidden = layer.hidden = true;
    if (dialog.hasAttribute('data-diving')) {
      dialog.removeAttribute('data-diving');
      for (const node of controls) node.inert = false;
      system.style.removeProperty('--recede');
      system.style.removeProperty('--exposure');
      system.style.visibility = '';
      system.style.removeProperty('--zoom');
    }
    layer.width = layer.height = 1;
  }
  function land() {
    const reveal = !still() && diving();
    finish();
    if (reveal) {
      const veil = document.createElement('div');
      veil.style.cssText =
        'position:fixed;inset:0;pointer-events:none;background:#010104;z-index:2147483647';
      document.body.append(veil);
      const fade = veil.animate?.([{ opacity: 1 }, { opacity: 0 }], {
        duration: 740,
        easing: 'ease-out'
      });
      if (fade) fade.oncancel = fade.onfinish = () => veil.remove();
      else veil.remove();
    }
  }
  function dive() {
    if (!active) return;
    if (still() || !ctx || diving()) return finish();
    clearInterval(timer);
    captured = elapsed;
    last = 0;
    dialog.setAttribute('data-diving', '');
    for (const node of controls) node.inert = true;
    button.textContent = 'Skip';
    button.focus({ preventScroll: true });
    refresh();
  }
  function tick() {
    button.textContent = 'Enter YUTORI · ' + remaining + 's';
  }
  function start() {
    active = true;
    elapsed = 0;
    captured = null;
    remaining = 30;
    button.hidden = false;
    tick();
    timer = setInterval(() => {
      if (document.hidden) return;
      --remaining;
      if (remaining === 0 || (remaining === duration && !still() && ctx)) dive();
      else tick();
    }, 1000);
  }
  button.onclick = dive;

  // Build tiny luminous point sprites once. The simulation only draws the
  // faint outer population on the map. Finer dust resolves during approach.
  function prepare() {
    const rng = random(733);
    grains = Array.from({ length: 3300 }, (_, i) => ({
      offset: rng(),
      angle: rng() * TAU,
      inclination: rng() * 2 - 1,
      speed: 0.088 + 0.108 * rng(),
      scatter: rng(),
      bright: rng() ** 4,
      hue: i % 5 === 0 ? 2 : i % 3 === 0 ? 1 : 0
    }));
    sprites = ['255,226,174', '255,248,232', '165,208,255'].map((rgb) => {
      const tile = buffer(32),
        c = tile.getContext('2d');
      halo(c, 16, 16, 16, rgb, 0.58);
      halo(c, 16, 16, 5, rgb);
      disc(c, 16, 16, 2.25, 'rgb(' + rgb + ')');
      return tile;
    });
  }
  // The core forms at the centre of the existing solar surface. Both
  // rendering paths receive the same changing solar radius.
  function advance(dt, model, low) {
    if (!active) return false;
    if (still()) {
      layer.hidden = true;
      if (diving()) {
        finish();
        return true;
      }
      return false;
    }
    elapsed += Math.min(0.16, dt);
    if (!diving()) return false;
    const age = elapsed - captured;
    if (age >= duration) {
      land();
      return true;
    }
    const collapse = ease((age - 0.45) / 1.35);
    model.bodies[0].r *= 1 - 0.99 * collapse;
    system.style.setProperty('--recede', String(1 - ease((age - 0.65) / 2.65)));
    system.style.setProperty('--exposure', String(1 - ease((age - 0.7) / 3.85)));
    system.style.visibility = age >= 4.55 ? 'hidden' : '';
    system.style.setProperty('--zoom', String(1 + (low ? 0.1 : 0.33) * ease(age / 3.4)));
    model.diveAge = age;
    return false;
  }
  function paint(model, w, h, low) {
    if (!active || !ctx || still()) return;
    if (!grains) prepare();
    const age = diving() ? elapsed - captured : 0;
    if (diving() && !orbit) orbit = gasOrbits(random(780));
    const focus = ease(age / 1.88);
    const emergence = ease((age - 0.6) / 1.38);
    const plunge = clamp((age - 4.15) / 1.85);
    const diagonal = Math.hypot(w, h);
    const shadow =
      model.u * (0.066 + 0.032 * ease((age - 1) / 3.6)) * emergence + diagonal * 0.52 * plunge ** 4;
    const q = Math.min(
      devicePixelRatio || 1,
      low ? 1.1 : 1.6,
      Math.sqrt((low ? 550000 : 1440000) / (w * h))
    );
    const width = Math.round(w * q),
      height = Math.round(h * q);
    if (layer.width !== width || layer.height !== height) {
      layer.width = width;
      layer.height = height;
    }
    layer.hidden = false;
    const c = ctx,
      s = model.bodies[0];
    c.setTransform(q, 0, 0, q, 0, 0);
    c.clearRect(0, 0, w, h);
    c.save();
    c.translate(s.x, s.y);
    const zoom = 1 + 0.33 * ease(age / 3.4) + 0.65 * ease((age - 4.4) / 1.6);
    c.scale(zoom, zoom);
    c.rotate(-0.17 - 0.058 * ease(age / duration));
    if (shadow > 0.1) {
      // Dimming at the limb preserves the galaxy colour outside the shadow.
      const absorb = c.createRadialGradient(0, 0, shadow * 0.98, 0, 0, shadow * 2.17);
      absorb.addColorStop(0, '#010104');
      absorb.addColorStop(0.21, '#09040cbf');
      absorb.addColorStop(1, '#0b040b00');
      c.fillStyle = absorb;
      c.fillRect(-shadow * 2.2, -shadow * 2.2, shadow * 4.4, shadow * 4.4);
      disc(c, 0, 0, shadow, '#010104');
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = emergence * (1 - ease((age - 5.26) / 0.64));
      if (disk?.naturalWidth) c.drawImage(disk, -7 * shadow, -3 * shadow, 14 * shadow, 6 * shadow);
      orbit(c, age, shadow, sprites[1], c.globalAlpha, low);
    }

    c.globalCompositeOperation = 'lighter';
    const time = elapsed + age * age * 0.115;
    const count = low ? 1450 : grains.length;
    const exposure = 1 - ease((age - 4.38) / 1.22);
    const bounds = [...model.bodies.slice(1), model.moon, ...model.satellites];
    const angle = -0.17 - 0.058 * ease(age / duration);
    const co = cos(angle),
      si = sin(angle);
    for (let i = 0; i < (age ? count : 220); i++) {
      const g = grains[i];
      const f = (g.offset + time * g.speed) % 1;
      const entry = i < 220 ? 0.58 : Math.sqrt(focus) * ease((age - g.scatter * 0.48) / 0.95);
      if (!entry) continue;
      // Kepler-like angular acceleration and a shallow, inclined disk.
      // Infall steepens again once the orbit reaches the inner edge.
      const r0 = diagonal * (0.45 + 0.33 * g.scatter);
      const landing = Math.max(s.r, shadow);
      const radial = 1 - f * f;
      const settle = ease((f - 0.35) / 0.5) * focus;
      const radius =
        landing * (0.91 + 0.25 * radial) + (r0 - landing) * radial * (1 - settle * 0.91);
      const theta = g.angle + 0.15 * f + f ** 4 * (1.6 + 1.15 * g.scatter) + settle * 1.18;
      const x = radius * cos(theta);
      const plane = radius * sin(theta);
      const tilt = 1 - settle * (0.88 - 0.21 * g.inclination);
      const y = plane * tilt;
      const depth = plane * sqrt(Math.max(0, 1 - tilt * tilt)) + radius * g.inclination * 0.42;
      const perspective = 1 / (1 - (0.43 * depth) / diagonal);
      const px = x * perspective,
        py = y * perspective;
      const dist = Math.hypot(px, py);
      if (dist <= landing) continue;
      if (
        Math.abs((px * co - py * si) * zoom) > w / 2 + 10 ||
        Math.abs((px * si + py * co) * zoom) > h / 2 + 10
      )
        continue;
      const sx = px * co - py * si + s.x,
        sy = px * si + py * co + s.y;
      if (sx < 0 || sy < 0 || sx > w || sy > h) continue;
      if (
        age < 3.3 &&
        bounds.some(
          (p) =>
            depth < (p.depth || 0) * model.u * 0.22 && (sx - p.x) ** 2 + (sy - p.y) ** 2 < p.r * p.r
        )
      )
        continue;
      const fade = ease(f * 6) * ease((dist - landing) / Math.max(1, landing * 0.15));
      const brightness = entry * exposure * fade * (0.42 + g.bright * 0.58);
      if (brightness < 0.018) continue;
      const size = (2.8 + g.bright * 4.25) * perspective * (w < 600 ? 0.78 : 1);
      c.globalAlpha = brightness;
      const point = sprites[settle > 0.42 ? 0 : g.hue];
      c.drawImage(point, px - size, py - size, 2 * size, 2 * size);
      // Motion blur samples follow the actual curved trajectory. Cap the
      // shutter near the eye to keep the sky free of straight speed lines.
      if (age > 0 && g.bright > 0.45 && f > 0.22 && focus > 0) {
        const df = Math.min(0.006, g.speed * (1 + 0.23 * age) * 0.014);
        const dr = 2 * f * df * (r0 - landing) * (1 - settle * 0.91);
        const da = df * (0.15 + 4 * f ** 3 * (1.6 + 1.15 * g.scatter));
        const tx = (dr * cos(theta) + radius * da * sin(theta)) * perspective;
        const ty = (dr * sin(theta) - radius * da * cos(theta)) * tilt * perspective;
        for (let j = 1; j <= 3; j++) {
          c.globalAlpha = brightness * focus * (4 - j) * 0.13;
          c.drawImage(
            point,
            px + (tx * j) / 3 - size,
            py + (ty * j) / 3 - size,
            2 * size,
            2 * size
          );
        }
      }
    }
    c.restore();
    if (age > 5.36) {
      c.fillStyle = 'rgba(1,1,4,' + ease((age - 5.36) / 0.54) + ')';
      c.fillRect(0, 0, w, h);
    }
  }
  return { start, stop, advance, paint, diving, dive };
}
