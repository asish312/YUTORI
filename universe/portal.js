// A small accretion disk around the entry control. Only the final approach
// needs a screen-sized surface. Use a fixed set of particles for continuity.
function entryPortal(button, dialog, still, finish) {
  const canvas = button.querySelector('canvas'),
    c = canvas.getContext('2d');
  const seconds = button.querySelector('b');
  const rand = random(1047);
  const dust = Array.from({ length: 170 }, () => ({
    phase: rand(),
    theta: rand() * TAU,
    speed: 0.19 + rand() * 0.24,
    tilt: rand() * 0.68 + 0.32,
    size: 0.32 + rand() * 0.98,
    color: ['#ffca82', '#fff0cb', '#bdadff', '#95d9ff'][Math.floor(rand() * 4)]
  }));
  let raf, timer, remaining, approach, last, time, origin;
  function stop() {
    clearInterval(timer);
    cancelAnimationFrame(raf);
    button.hidden = true;
    dialog.removeAttribute('data-diving');
    approach = null;
  }
  function enter() {
    if (approach !== null || button.hidden) return;
    clearInterval(timer);
    if (still() || !c) return finish();
    const box = canvas.getBoundingClientRect();
    origin = [box.x + box.width / 2, box.y + box.height / 2];
    approach = performance.now();
    dialog.setAttribute('data-diving', '');
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(draw);
  }
  // Light wraps over and under the silhouette, leaving the core dark.
  const lens = Array.from({ length: 80 }, (_, i) => {
    const r = 11.6 + Math.pow(i / 80, 2) * 27;
    const path = new Path2D();
    for (let j = -40; j <= 40; j++) {
      const x = (r * j) / 40;
      const y =
        Math.sqrt(Math.max(0, 1 - (x / r) ** 2)) *
        (r * 0.095 + (10.6 - 0.11 * i) * Math.exp((-x * x) / 122));
      path.lineTo(x, -y);
    }
    path.moveTo(r, 0);
    path.ellipse(0, 0, r, r * 0.13, 0, 0, Math.PI);
    return path;
  });
  function draw(ms) {
    const diving = approach !== null,
      quiet = still();
    const u = diving ? clamp((ms - approach) / 1370) : 0;
    if (diving && (quiet || u >= 1)) {
      finish();
      if (!quiet)
        document.getElementById('app')?.animate?.(
          [
            { opacity: 0, transform: 'scale(.986)' },
            { opacity: 1, transform: 'none' }
          ],
          { duration: 460, easing: 'ease-out' }
        );
      return;
    }
    if (!diving && !quiet && ms - last < 32) {
      raf = requestAnimationFrame(draw);
      return;
    }
    const dt = Math.min(50, ms - last) / 1000;
    last = ms;
    if (!quiet) time += dt * (1 + Math.max(0, 6 - remaining) * 0.32 + u * 5);
    const w = diving ? dialog.clientWidth : 136,
      h = diving ? dialog.clientHeight : 136;
    const dpr = diving ? Math.min(1.5, devicePixelRatio) : 2;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    c.save();
    const focus = ease(u / 0.64);
    if (diving) {
      c.fillStyle = 'rgba(2,2,12,' + 0.93 * ease(u / 0.86) + ')';
      c.fillRect(0, 0, w, h);
      c.translate(
        origin[0] * (1 - focus) + (w / 2) * focus,
        origin[1] * (1 - focus) + (h / 2) * focus
      );
    } else c.translate(68, 68);
    const size = 1 + Math.min(w, h) * 0.008 * focus + Math.hypot(w, h) * 0.075 * Math.pow(u, 10);
    c.scale(size, size);
    c.rotate(-0.18 - u * 0.22);
    const glow = c.createRadialGradient(0, 0, 7, 0, 0, 56);
    glow.addColorStop(0, '#fff2c7');
    glow.addColorStop(0.12, '#ff934ca8');
    glow.addColorStop(0.39, '#9752cc55');
    glow.addColorStop(1, '#3026a300');
    c.fillStyle = glow;
    c.fillRect(-56, -56, 112, 112);
    c.globalCompositeOperation = 'lighter';
    // Infall accelerates towards the photon ring. A trail follows the same
    // spiral as its leading point, so the flow reads inward even on slow frames.
    for (const p of dust) {
      const f = (p.phase + time * p.speed) % 1;
      c.globalAlpha = Math.sin(f * Math.PI) * 0.86;
      c.strokeStyle = p.color;
      c.lineWidth = p.size / (1 + focus * 3);
      c.lineCap = 'round';
      c.beginPath();
      for (let j = 0; j < 5; j++) {
        const v = f - j * (0.002 + focus * 0.002);
        const r = 10 + (1 - v * v) * (55 + focus * 22);
        const a = p.theta + v * v * 5;
        c.lineTo(r * cos(a), r * sin(a) * p.tilt);
      }
      c.stroke();
    }
    c.globalAlpha = 1;
    c.lineWidth = 0.17;
    lens.forEach((path, i) => {
      c.strokeStyle = i % 4 ? '#ff9e5b73' : '#ffecc6a6';
      c.stroke(path);
    });
    for (let i = 0; i < 180; i++) {
      const p = dust[i % dust.length],
        r = 11.6 + p.tilt * 15,
        a = p.theta + time * p.speed * 5;
      c.lineWidth = 0.15;
      c.strokeStyle = i % 2 ? '#ff974365' : '#fdd49375';
      c.beginPath();
      c.arc(0, 0, r, a, a + 0.6);
      c.stroke();
    }
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#02010a';
    c.strokeStyle = '#ffedb7';
    c.lineWidth = 0.6;
    c.beginPath();
    c.arc(0, 0, 11, 0, TAU);
    c.fill();
    c.stroke();
    if (!diving) {
      c.lineWidth = 0.9;
      c.strokeStyle = '#ffe2ad';
      c.beginPath();
      c.arc(0, 0, 16, -1.25, -1.25 + (TAU * remaining) / 30);
      c.stroke();
    }
    c.restore();
    if (!quiet) raf = requestAnimationFrame(draw);
  }
  function tick() {
    seconds.textContent = remaining + 's';
    button.setAttribute('aria-label', 'Enter YUTORI in ' + remaining + ' seconds');
    if (still() && c) draw(performance.now());
  }
  function start() {
    button.hidden = false;
    remaining = 30;
    approach = null;
    last = performance.now();
    time = 0;
    tick();
    if (!still() && c) raf = requestAnimationFrame(draw);
    timer = setInterval(() => {
      if (!document.hidden) {
        if (--remaining === 0) enter();
        else tick();
      }
    }, 1000);
  }
  button.onclick = enter;
  return { start, stop };
}
