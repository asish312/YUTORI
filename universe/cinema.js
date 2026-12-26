// Opt-in storyboard for the public sandbox. Use the map's own scene clock,
// world coordinates and texture renderer throughout the flight.
function cinematicEntry(button, dialog, still, finish) {
  const controls = [...dialog.querySelectorAll('header, #fact')];
  const layer = buffer(1);
  const bloomMap = buffer(1);
  const soft = bloomMap.getContext('2d');
  layer.setAttribute('aria-hidden', 'true');
  const c = layer.getContext('2d');
  // Sample a route once per visit. Retain the phase across viewport changes.
  let route;
  function centre(w, h, phase, radius) {
    const u = Math.min(w, h);
    return [
      w / 2 + Math.min(w * 0.36, u * 0.49) * radius * cos(phase),
      h / 2 + Math.min(h * 0.33, u * 0.48) * radius * sin(phase)
    ];
  }
  function chooseRoute(model, w, h) {
    const worlds = [...model.bodies, model.moon, ...model.satellites];
    let best,
      score = -Infinity;
    // Prefer open sky for the first sweep before the planets begin to fall.
    for (let i = 0; i < 32; i++) {
      const phase = Math.random() * TAU;
      const sweep = (Math.random() < 0.5 ? -1 : 1) * (0.87 + Math.random() * 0.74);
      const radius = 0.77 + Math.random() * 0.19;
      let clearance = Infinity;
      for (let j = 0; j <= 8; j++) {
        const [x, y] = centre(w, h, phase + (sweep * j) / 8, radius);
        for (const p of worlds) clearance = Math.min(clearance, Math.hypot(x - p.x, y - p.y) - p.r);
      }
      if (clearance > score) {
        best = { phase, sweep, radius };
        score = clearance;
      }
      if (score > model.u * 0.072) break;
    }
    return best;
  }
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
  const duration = flightDuration;
const title=document.createElement('span'), counter=document.createElement('small');
title.textContent='Enter YUTORI';
counter.setAttribute('aria-hidden','true');
button.replaceChildren(title,counter);
let age = 0,
    shownSec = -1,
    active = false;
  function updateLabel() {
    const sec = Math.max(0, Math.ceil(duration - age));
    if (sec !== shownSec) {
      shownSec = sec;
      button.style.setProperty('--p', Math.min(1, age / duration).toFixed(4));
      counter.textContent = sec > 0 ? sec + 's' : '';
    }
  }
  function start() {
    if (still() || !c || !soft) return finish();
    active = true;
    age = 0;
    shownSec = -1;
    button.before(layer);
    dialog.setAttribute('data-diving', '');
    for (const node of controls) node.inert = true;
    button.hidden = false;
    button.title = 'Enter YUTORI now · Esc to skip';
    // Update smooth progress sweep every frame for the corner Enter pill.
    button.style.setProperty('--p', Math.min(1, age / duration).toFixed(4));
    updateLabel();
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
    if (still() || age >= duration) {
      finish();
      return true;
    }
    // Update smooth progress sweep every frame for the corner Enter pill.
    button.style.setProperty('--p', Math.min(1, age / duration).toFixed(4));
    updateLabel();
    const sceneAge=age*30/duration;
    if (sceneAge >= 26.7) {
      document.body.style.setProperty('--entry-copy', String(ease((sceneAge - 29.48) / 0.52)));
      revealToday();
      dialog.style.opacity = String(1 - ease((sceneAge - 27) / 2.45));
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
      t = (age * 30 * 25) / (duration * 28);
    const bloom = ease((t - 3) / 11),
      fall = ease((t - 14) / 10),
      end = ease((t - 21) / 4);
    route ??= chooseRoute(model, w, h);
    const phase = route.phase + route.sweep * (t / 15 + fall * 0.28);
    const [x, y] = centre(w, h, phase, route.radius * (1 - 0.16 * fall - 0.08 * end));
    // Interstellar feel: steady compact accretion disk pulling everything inward (never ballooning over the Sun).
    const span = u * (0.15 + 0.27 * bloom + 0.05 * end);
    const core = u * (0.022 + 0.008 * bloom + 0.006 * fall) * (1 - end * 0.68);
    const turn = t * 0.095 + fall * 1.75 + end * 1.65;
    const tilt = 0.72 - 0.3 * fall;
    const sky = get('#stardust');
    sky.style.opacity = String(1 - ease(t / 4));
    if (t < 4) stardust(performance.now(), w, h);
    // Depth and perspective vary along each stream. Preserve the local
    // coordinates of each textured planet until its orbit starts decaying.
    // Natural gravitational infall: gentle cubic ease-in with zero abrupt radius snapping or jumping.
    const bodies = [...model.bodies, model.moon, ...model.satellites];
    for (const [i, p] of bodies.entries()) {
      const start = i === 0 ? 19.2 : 13.6 + i * 0.42;
      const raw = i === 0 ? ease((t - start) / 6.0) : ease((t - start) / 9.8);
      if (!raw) continue;
      // Smooth gravity curve: starts imperceptibly slow, accelerates organically toward the horizon.
      const k = raw * raw * (1.3 - 0.3 * raw);
      const shrink = raw * raw * raw;
      const dx = p.x - x,
        dy = (p.y - y) / tilt,
        a = -k * (i === 0 ? 0.65 : 1.45);
      p.x = x + (dx * cos(a) - dy * sin(a)) * (1 - k);
      p.y = y + (dy * cos(a) + dx * sin(a)) * tilt * (1 - k);
      p.r *= 1 - 0.992 * shrink;
      if (p.button) {
        let overlapFade = 1;
        for (let h = 0; h < Math.min(3, model.bodies.length); h++) {
          const hero = model.bodies[h];
          const dist = Math.hypot(p.x - hero.x, p.y - hero.y);
          const clearDist = hero.r + p.r;
          if (dist < clearDist) {
            overlapFade = Math.min(overlapFade, 0.22 + 0.78 * ease(dist / Math.max(1, clearDist)));
          }
        }
        p.button.style.left = p.x + 'px';
        p.button.style.top = p.y + 'px';
        p.button.style.setProperty('--d', 2 * p.r + 'px');
        p.button.style.opacity = String((1 - ease((raw - 0.72) / 0.28)) * overlapFade);
      }
    }
    if (opening.mandala!==false && t<17) {
      const sun=model.bodies[0];
      c.save();
      c.translate(sun.x,sun.y);
      c.rotate(t*.034);
      c.scale(sun.r,sun.r);
      c.globalAlpha=(.39+.09*sin(t*1.5))*(1-ease((t-11)/6));
      c.strokeStyle='#ffdfac';
      c.lineWidth=.85/sun.r;
      for(let i=0;i<16;i++){
        c.rotate(TAU/16);
        c.beginPath();
        c.moveTo(1.03,0);
        c.bezierCurveTo(1.26,-.27,1.58,-.21,1.84,0);
        c.bezierCurveTo(1.58,.21,1.26,.27,1.03,0);
        c.stroke();
        disc(c,1.93,0,.018,'#ffe9b0');
      }
      c.beginPath();c.arc(0,0,1.56,0,TAU);c.stroke();c.restore();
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
        (0.032 + 0.155 * path.brightness) *
        (low ? 1.9 : 1) *
        (0.75 + 0.9 * bloom);
      c.lineWidth = (0.28 + path.width * 1.15) * (u / 790);
      c.stroke();
      if (i % 5 === 0) {
        c.lineWidth = u * (0.0035 + 0.016 * path.width);
        c.globalAlpha *= 0.16;
        c.stroke();
      }
    }
    for (let i = 0; i < (low ? 2400 : dust.length); i++) {
      const g = dust[i];
      const f = (g.r + 10 - (t * 0.042 + fall * 0.44 + end * 0.85) * g.speed) % 1;
      const [a, b, z] = point(g.path, f ** 1.5, g.offset * 0.72);
      if (x + a < 0 || x + a > w || y + b < 0 || y + b > h) continue;
      const size = (1.2 + g.size * 3.8) * (0.94 + (0.28 * z) / u);
      c.globalAlpha = opacity * (0.36 + 0.64 * g.size) * ease(f * 14) * ease((1 - f) * 5.5);
      c.drawImage(lights[g.path.arm], a - size, b - size, size * 2, size * 2);
    }
    // Tight restrained bloom (crisp Interstellar clarity, zero muddy wash across the Sun).
    soft.clearRect(0, 0, bloomMap.width, bloomMap.height);
    soft.drawImage(layer, 0, 0, bloomMap.width, bloomMap.height);
    c.globalAlpha = 0.22;
    c.drawImage(bloomMap, -x, -y, w, h);
    c.globalAlpha = opacity * (0.14 + 0.34 * bloom);
    halo(c, 0, 0, core * 3.4, '255,196,132', 0.44);
    // Razor-sharp gravitational photon ring & lensed Gargantua edge around the pitch-black shadow.
    const ringAlpha = opacity * (1 - ease((t - 22.4) / 2.2));
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = ringAlpha;
    disc(c, 0, 0, core * 0.86, '#020206');
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = 'rgba(255,222,168,' + (0.85 * ringAlpha).toFixed(3) + ')';
    c.lineWidth = Math.max(1.1, u * 0.0022);
    c.beginPath();
    c.arc(0, 0, core * 0.9, 0, TAU);
    c.stroke();
    c.strokeStyle = 'rgba(255,186,112,' + (0.46 * ringAlpha).toFixed(3) + ')';
    c.lineWidth = Math.max(1.8, u * 0.0042);
    c.beginPath();
    c.ellipse(0, 0, core * 1.12, core * 0.96, -0.19, 0, TAU);
    c.stroke();
    // Sharp white-hot inner photon rim.
    c.strokeStyle = 'rgba(255,250,236,' + (0.72 * ringAlpha).toFixed(3) + ')';
    c.lineWidth = Math.max(0.65, u * 0.0011);
    c.beginPath();
    c.arc(0, 0, core * 0.87, 0, TAU);
    c.stroke();
    // The Sun stays crisp and unwashed while orbiting dust passes behind planets.
    c.globalCompositeOperation = 'destination-out';
    for (const p of bodies) {
      c.globalAlpha = p === model.bodies[0] ? 0.98 - 0.35 * fall : 0.84;
      disc(c, p.x - x, p.y - y, p.r, 'black');
    }
    c.restore();
  }
  return { start, stop, advance, compose, diving: () => active, dive: finish, progress: () => 0 };
}
