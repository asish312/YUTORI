// A shared, bounded particle field. Each view owns its own rendering clock.
function starStream(surface) {
  const ctx = surface.getContext('2d'),
    rng = random(894);
  const stars = Array.from({ length: 170 }, () => [rng(), rng(), rng(), rng() * 6.28]);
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
  return (now, width, height) => {
    if (surface.width !== width || surface.height !== height) {
      surface.width = width;
      surface.height = height;
    }
    ctx.clearRect(0, 0, width, height);
    const t = now / 1000;
    for (const [u, v, z, phase] of stars) {
      let a = (u * width + t * (1 + 5 * z)) % width,
        b = v * height + 8 * Math.sin(phase + t * 0.4);
      const pull = Math.max(0, 1 - Math.hypot(x - a, y - b) / 108);
      a += (x - a) * pull * 0.45;
      b += (y - b) * pull * 0.45;
      ctx.globalAlpha = Math.min(1, 0.35 + 0.29 * Math.sin(phase + t * 1.4) + pull);
      ctx.fillStyle = z > 0.7 ? '#ffdfaa' : '#bee5ff';
      ctx.beginPath();
      ctx.arc(a, b, 0.4 + z + pull * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const cycle = Math.floor(t / 9),
      f = (t % 9) / 1.9;
    if (f < 1) {
      const a = width * (0.98 - f * 0.74),
        b = height * (0.04 + (cycle % 4) * 0.11 + f * 0.39);
      const g = ctx.createLinearGradient(a, b, a + 100, b - 48);
      g.addColorStop(0, '#eafaff');
      g.addColorStop(1, '#82cfff00');
      ctx.save();
      ctx.globalAlpha = Math.sin(Math.PI * f);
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
