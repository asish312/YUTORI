// Lively, glowing, twinkling starfield with soft Airy-disc halos and crisp circular cores.
function starStream(surface) {
  const ctx = surface.getContext('2d'),
    rng = random(894);
  const stars = Array.from({ length: 190 }, () => {
    const dir = rng() * TAU;
    const spd = 0.002 + rng() * 0.009;
    return [rng(), rng(), rng(), rng() * TAU, Math.cos(dir) * spd, Math.sin(dir) * spd];
  });
  const glows = ['188,216,255', '255,234,198', '242,246,255', '255,212,176'].map((rgb) => {
    const sp = buffer(28),
      gc = sp.getContext('2d');
    halo(gc, 14, 14, 14, rgb, 0.38);
    halo(gc, 14, 14, 5.5, rgb, 0.72);
    disc(gc, 14, 14, 1.05, '#ffffff');
    return sp;
  });
  let dust;
  function prepareDust() {
    const light = buffer(24);
    const c = light.getContext('2d');
    halo(c, 12, 12, 12, '255,244,218', 0.42);
    halo(c, 12, 12, 4, '255,250,236', 0.72);
    disc(c, 12, 12, 1.3, '#fffdf8');
    const grains = Array.from({ length: 320 }, () => [rng(), rng(), rng(), rng() * TAU]);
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
    const count = Math.min(field.length, low ? 180 : 320);
    const gather = ease(progress / 0.38);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < count; i++) {
      const [u, v, z, phase, vx = 0.003, vy = 0.001] = field[i];
      // Every particle travels along its own unique vector & subtle curved drift across the screen!
      const fx = (((u + t * vx * (0.4 + 0.8 * z)) % 1) + 1) % 1;
      const fy = (((v + t * vy * (0.4 + 0.8 * z)) % 1) + 1) % 1;
      let a = fx * width + 6 * Math.sin(phase + t * (0.22 + 0.15 * z)),
        b = fy * height + 6 * Math.cos(phase + t * (0.19 + 0.14 * z));
      const pull = Math.max(0, 1 - Math.hypot(x - a, y - b) / 92);
      a += (x - a) * pull * 0.18;
      b += (y - b) * pull * 0.18;
      const twinkle = 0.52 + 0.48 * Math.sin(phase * 3.1 + t * (0.9 + z * 1.9));
      const alpha = Math.min(0.92, (0.2 + 0.58 * z ** 2) * twinkle + pull * 0.38);
      let blend = 0;
      if (progress && sun) {
        const dx = a - sun.x,
          dy = b - sun.y;
        const distance = Math.hypot(dx, dy);
        const travel = ease((progress - 0.16 * z) / (0.66 + (0.2 * phase) / TAU));
        const radius = distance + (sun.r * (0.97 + 0.35 * z) - distance) * travel;
        const angle = Math.atan2(dy, dx) + travel * (0.14 + 0.12 * sin(phase));
        a = sun.x + radius * cos(angle);
        b = sun.y + radius * sin(angle);
        blend = i < stars.length ? gather : ease((progress - 0.18 * z) / 0.3);
        const fade = ease((radius / sun.r - 1) / 0.22) * (1 - ease((progress - 0.72) / 0.24));
        const size = 1.6 + 2.0 * z ** 3;
        ctx.globalAlpha = blend * fade * (0.2 + 0.4 * z);
        ctx.drawImage(dust.light, a - size, b - size, size * 2, size * 2);
        if (i >= stars.length || blend === 1) continue;
      }
      ctx.globalAlpha = alpha * (1 - blend);
      if (z > 0.68) {
        const gs = 6 + (z - 0.68) * 24 + pull * 6;
        ctx.drawImage(glows[i % glows.length], a - gs / 2, b - gs / 2, gs, gs);
      } else {
        ctx.fillStyle = z > 0.48 ? '#f4f8ff' : '#c9dfff';
        disc(ctx, a, b, 0.42 + z * 0.55, ctx.fillStyle);
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    const cycle = Math.floor(t / 19),
      f = (t % 19) / 1.1;
    if (f < 1 && gather < 1) {
      const a = width * (0.94 - f * 0.56),
        b = height * (0.06 + (cycle % 4) * 0.12 + f * 0.26);
      const g = ctx.createLinearGradient(a, b, a + 62, b - 30);
      g.addColorStop(0, 'rgba(244,248,255,0.65)');
      g.addColorStop(1, 'rgba(180,210,255,0)');
      ctx.save();
      ctx.globalAlpha = Math.sin(Math.PI * f) * (1 - gather) * 0.45;
      ctx.strokeStyle = g;
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(a, b);
      ctx.lineTo(a + 62, b - 30);
      ctx.stroke();
      ctx.restore();
    }
  };
}
