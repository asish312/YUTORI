// A shared, bounded particle field. Each view owns its own rendering clock.
function starStream(surface) {
  const ctx = surface.getContext('2d'),
    rng = random(894);
  const stars = Array.from({ length: 170 }, () => [rng(), rng(), rng(), rng() * 6.28]);
  let dust;
  function prepareDust() {
    const light = buffer(32);
    const c = light.getContext('2d');
    halo(c, 16, 16, 16, '255,213,149', 0.58);
    halo(c, 16, 16, 6, '255,240,204');
    disc(c, 16, 16, 2.6, '#fffaeb');
    const grains = Array.from({ length: 850 }, () => [rng(), rng(), rng(), rng() * TAU]);
    return { light, grains: stars.concat(grains) };
  }
  let x = -1000,
    y = -1000;
  surface.parentNode.addEventListener('pointermove', (e) => {
    const box = surface.getBoundingClientRect();
    x = e.clientX - box.left;
    y = e.clientY - box.top;
  });
  surface.parentNode.addEventListener('pointerleave', () => {
    x = -1000;
  });
  return (now, width, height, sun, progress = 0, low = false) => {
    if (surface.width !== width || surface.height !== height) {
      surface.width = width;
      surface.height = height;
    }
    ctx.clearRect(0, 0, width, height);
    const t = now / 1000;
    if (progress && !dust) dust = prepareDust();
    const field = progress ? dust.grains : stars;
    const count = Math.min(field.length, low ? 480 : Math.max(420, (width * height) / 920));
    const gather = ease(progress / 0.34);
    for (let i = 0; i < count; i++) {
      const [u, v, z, phase] = field[i];
      let a = (u * width + t * (1 + 5 * z)) % width,
        b = v * height + 8 * Math.sin(phase + t * 0.4);
      const pull = Math.max(0, 1 - Math.hypot(x - a, y - b) / 108);
      a += (x - a) * pull * 0.45;
      b += (y - b) * pull * 0.45;
      const alpha = Math.min(1, 0.35 + 0.29 * Math.sin(phase + t * 1.4) + pull);
      let blend = 0;
      if (progress) {
        // Start at the same drifting positions. Stagger arrivals and let
        // the light dissolve in the corona without drawing over the Sun.
        const dx = a - sun.x,
          dy = b - sun.y;
        const distance = Math.hypot(dx, dy);
        const travel = ease((progress - 0.14 * z) / (0.65 + (0.23 * phase) / TAU));
        const radius = distance + (sun.r * (0.96 + 0.4 * z) - distance) * travel;
        const angle = Math.atan2(dy, dx) + travel * (0.26 + 0.22 * sin(phase));
        a = sun.x + radius * cos(angle);
        b = sun.y + radius * sin(angle);
        blend = i < stars.length ? gather : ease((progress - 0.16 * z) / 0.28);
        const fade = ease((radius / sun.r - 1) / 0.25) * (1 - ease((progress - 0.7) / 0.25));
        const size = 2.8 + 3.6 * z ** 3;
        ctx.globalAlpha = blend * fade * (0.34 + 0.6 * z);
        ctx.drawImage(dust.light, a - size, b - size, size * 2, size * 2);
        if (i >= stars.length || blend === 1) continue;
      }
      ctx.globalAlpha = alpha * (1 - blend);
      ctx.fillStyle = z > 0.7 ? '#ffdfaa' : '#bee5ff';
      ctx.beginPath();
      ctx.arc(a, b, 0.4 + z + pull * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const cycle = Math.floor(t / 9),
      f = (t % 9) / 1.9;
    if (f < 1 && gather < 1) {
      const a = width * (0.98 - f * 0.74),
        b = height * (0.04 + (cycle % 4) * 0.11 + f * 0.39);
      const g = ctx.createLinearGradient(a, b, a + 100, b - 48);
      g.addColorStop(0, '#eafaff');
      g.addColorStop(1, '#82cfff00');
      ctx.save();
      ctx.globalAlpha = Math.sin(Math.PI * f) * (1 - gather);
      ctx.strokeStyle = g;
      ctx.beginPath();
      ctx.moveTo(a, b);
      ctx.lineTo(a + 100, b - 48);
      ctx.stroke();
      ctx.shadowColor = '#84ccff';
      ctx.shadowBlur = 10;
      ctx.fillStyle = 'white';
      ctx.beginPath();
      ctx.arc(a, b, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };
}
