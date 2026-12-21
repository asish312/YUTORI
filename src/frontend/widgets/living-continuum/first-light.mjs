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

/** The gold orbit of the YUTORI mark. Draw the far and near halves separately.
 * @param {Brush} c @param {number} x @param {number} y @param {number} r
 * @param {number} time @param {number} [formation] @param {number} [dust] */
export function orbit(c, x, y, r, time, formation = 1, dust = 1) {
  c.save();
  c.translate(x, y);
  c.rotate(-0.38 + Math.sin(time * 0.14) * 0.04);
  c.scale(r, r);
  halo(c, -0.6, -0.4, 2.65, 2.65, '#ffa65358');
  halo(c, 0.64, 0.51, 2.2, 2.2, '#528fff62');
  for (const front of [false, true]) {
    if (front) {
      const sphere = c.createRadialGradient(0.32, 0.36, 0.1, 0.17, 0.19, 1.24);
      ['#06091a', '#0e1732', '#343659', '#ad7564', '#ffe7ac'].forEach((color, i) =>
        sphere.addColorStop([0, 0.59, 0.81, 0.94, 1][i], color)
      );
      c.beginPath();
      c.arc(0, 0, 1, 0, turn);
      c.fillStyle = sphere;
      c.fill();
      c.strokeStyle = '#ffefc2b8';
      c.lineWidth = 0.012;
      c.stroke();
    }
    const start = front ? 0 : Math.PI;
    for (let i = 0; i < 22; i++) {
      const a = 1.35 + i * 0.045;
      c.beginPath();
      c.ellipse(0, 0, a, a * 0.165, 0, start, start + Math.PI * formation);
      c.strokeStyle = i === 8 || i === 18 ? '#ffedb6d9' : i < 6 ? '#ffd8a044' : '#ffce9640';
      c.lineWidth = i < 6 ? 0.036 : 0.01;
      c.stroke();
    }
    for (let i = 0; i < 280 * dust; i++) {
      const a = i * 2.4 + time * (0.25 + scatter(i) * 0.48);
      if (Math.sin(a) > 0 !== front) continue;
      const d = 1.25 + scatter(i + 81) * 1.34 + (1 - formation) * 5;
      disc(
        c,
        Math.cos(a) * d,
        Math.sin(a) * d * 0.165 + (scatter(i + 731) - 0.5) * (0.07 + 1 - formation),
        0.003 + scatter(i + 12) ** 5 * 0.014,
        '#ffebbcce'
      );
    }
  }
  halo(c, -0.73, -0.68, 0.68, 0.68, '#ffb05ec4');
  halo(c, -0.73, -0.68, 0.25, 0.25, '#fff8cf');
  halo(c, -0.73, -0.68, 1.05, 0.022, '#fff5cd');
  c.restore();
}

/** @param {number} v */
function ease(v) {
  v = Math.max(0, Math.min(1, v));
  return v * v * (3 - 2 * v);
}

/** @param {number} w @param {number} h */
export function planetPosition(w, h) {
  return {
    x: w * (w < 760 ? 0.884 : 0.871),
    y: w < 760 ? Math.min(174, h * 0.27) : h * 0.214,
    r: Math.min(w * 0.048, h * 0.082)
  };
}

/** Hold only while the snapshot is pending. Input always passes through.
 * @param {HTMLCanvasElement} canvas */
export function openSky(canvas) {
  const page = document.documentElement;
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const c = canvas.getContext('2d');
  if (
    !c ||
    media.matches ||
    page.dataset.motion === 'false' ||
    (page.hasAttribute('data-boot') && page.hasAttribute('data-skip-opening')) ||
    page.hasAttribute('data-universe-open')
  )
    return;
  const listeners = new AbortController();
  const opts = { signal: listeners.signal, passive: true };
  let raf = 0,
    start = 0,
    release = 0;
  function stop() {
    cancelAnimationFrame(raf);
    listeners.abort();
    canvas.hidden = true;
    canvas.removeAttribute('data-reveal');
    canvas.width = canvas.height = 1;
    document.dispatchEvent(new Event('firstlightend'));
  }
  for (const type of ['pointerdown', 'keydown', 'wheel', 'touchstart'])
    window.addEventListener(type, stop, opts);
  media.addEventListener('change', stop, opts);
  document.addEventListener('universechange', stop, opts);
  document.addEventListener('visibilitychange', stop, opts);
  canvas.hidden = false;
  /** @param {number} ms */
  function frame(ms) {
    if (!c) return;
    const loading = page.hasAttribute('data-boot');
    if (
      page.hasAttribute('data-universe-open') ||
      page.dataset.motion === 'false' ||
      (!loading &&
        (!document.querySelector('.continuum') || document.querySelector('dialog[open]')))
    )
      return stop();
    if (!start) start = ms;
    const t = (ms - start) / 1000;
    if (!loading && !release) release = Math.max(t, 1.24);
    const reveal = release ? ease((t - release) / 1.2) : 0;
    if (reveal === 1) return stop();
    if (reveal > 0 && !canvas.hasAttribute('data-reveal')) {
      canvas.setAttribute('data-reveal', '');
      document.dispatchEvent(new Event('firstlightreveal'));
    }
    const w = innerWidth,
      h = innerHeight,
      dpr = Math.min(devicePixelRatio, 1.5);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    const formation = ease(t / 1.06);
    const p = planetPosition(w, h);
    const x = w * 0.5 + (p.x - w * 0.5) * reveal,
      y = h * 0.43 + (p.y - h * 0.43) * reveal;
    const radius = Math.min(w * 0.16, h * 0.133);
    const r = radius * (0.04 + 0.96 * formation) * (1 - reveal) + p.r * reveal;
    const dust = page.dataset.particles === 'off' ? 0 : page.dataset.particles === 'soft' ? 0.4 : 1;
    c.globalAlpha = 1 - ease(reveal * 1.34);
    c.fillStyle = '#040817';
    c.fillRect(0, 0, w, h);
    halo(c, w * 0.3, h * 0.56, w * 0.55, h * 0.65, '#1d649050');
    halo(c, w * 0.74, h * 0.4, w * 0.42, h * 0.65, '#60317b53');
    for (let i = 0; i < 650 * dust; i++) {
      const a = i * 2.4 + t * 0.08;
      const d = scatter(i + 90);
      const outer = radius * (1.2 + d * 6.5);
      const spread = outer + (1 - formation) * radius * 3;
      const px = x + Math.cos(a) * spread,
        py = y + Math.sin(a) * spread * 0.76;
      disc(c, px, py, 0.4 + scatter(i) ** 5 * 1.1, i % 3 ? '#b0e3ff8c' : '#ffe1a5bc');
    }
    c.textAlign = 'center';
    c.font = '16px Georgia,serif';
    c.fillStyle = '#ffe9bc';
    c.fillText('Y  U  T  O  R  I', w / 2, y + radius * 1.93);
    c.globalAlpha = page.dataset.sky === 'cinematic' ? 1 : 1 - ease((reveal - 0.65) * 3);
    orbit(c, x, y, r, t * (1 - reveal), formation, dust);
    halo(
      c,
      x,
      y,
      radius * (1 - formation) * 3 + 2,
      18,
      '#fff5ce' +
        Math.round(255 * (1 - formation))
          .toString(16)
          .padStart(2, '0')
    );
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
}
