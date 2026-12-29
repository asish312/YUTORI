function mountAtlas(element, back) {
  const atlas = element.attachShadow({ mode: 'open' });
  atlas.append(get('#atlas-ui').content.cloneNode(true));
  element.style.setProperty('--sky', 'url(' + get('#universe-milkyway').src + ')');
  const sources = {};
  for (const key of [
    'sun',
    'moon',
    'earth',
    'mercury',
    'venus',
    'mars',
    'jupiter',
    'saturn',
    'uranus',
    'neptune'
  ])
    sources[key] = get('#universe-' + key).src;
  atlas
    .querySelectorAll('[data-help]')
    .forEach((el) => (el.onclick = () => atlas.querySelector('dialog').showModal()));
  atlas.querySelector('#dismiss').onclick = () => atlas.querySelector('dialog').close();
  atlas.querySelector('#back').onclick = back;

  const $ = (id) => atlas.getElementById(id),
    tau = Math.PI * 2,
    small = () => innerWidth <= 700;
  const planets = [
    [
      'Sun',
      'Our star',
      0,
      'The Sun holds almost all the mass in our solar system. The light reaching Earth right now left the Sun about eight minutes ago.',
      'sun',
      0
    ],
    [
      'Mercury',
      'Rocky planet',
      0.387,
      'The smallest planet is also the closest to the Sun. Mercury has a wispy exosphere that barely holds on to its atoms.',
      'mercury'
    ],
    [
      'Venus',
      'Rocky planet',
      0.723,
      'Venus is nearly Earth’s size. Its thick carbon dioxide atmosphere traps enough heat to melt lead on the surface.',
      'venus'
    ],
    [
      'Earth',
      'Rocky planet',
      1,
      'Earth is the only world known to support life. Its oceans cover about 71% of the surface, and its atmosphere shields us from harmful radiation.',
      'earth',
      1
    ],
    [
      'Mars',
      'Rocky planet',
      1.524,
      'Iron minerals in the dust give Mars its rusty color. Ancient river valleys and lake beds show that water once flowed here.',
      'mars'
    ],
    [
      'Jupiter',
      'Gas giant',
      5.203,
      'The largest planet has a powerful magnetic field. Its moon Ganymede is bigger than the planet Mercury.',
      'jupiter'
    ],
    [
      'Saturn',
      'Gas giant',
      9.54,
      'Saturn’s rings look solid from afar. Up close they are countless pieces of ice, rock and dust, each following its own orbit.',
      'saturn',
      2
    ],
    [
      'Uranus',
      'Ice giant',
      19.19,
      'Uranus spins almost on its side. Each pole gets roughly 42 Earth years of continuous sunlight, followed by 42 years of darkness.',
      'uranus'
    ],
    [
      'Neptune',
      'Ice giant',
      30.07,
      'Sunlight is about 900 times fainter here than on Earth. Even so, winds can race past 2,000 kilometres per hour.',
      'neptune'
    ],
    [
      'Moon',
      'Earth’s satellite',
      1,
      'The Moon is drifting away from Earth by about 3.8 centimetres a year. A signal from Earth takes about 1.3 seconds to reach it.',
      'moon'
    ]
  ];
  const beyond = [
    [
      'Neptune',
      'Outermost planet',
      30.07,
      'Neptune’s gravity shapes the paths of icy objects far beyond the last planet.',
      'neptune'
    ],
    [
      'Kuiper Belt',
      'Icy bodies',
      45,
      'This broad belt stretches from around 30 to 50 AU. Pluto is one of the largest worlds in it.',
      'solar-system/kuiper-belt'
    ],
    [
      'Heliopause',
      'Solar wind boundary',
      120,
      'Here the Sun’s wind meets interstellar space. Voyager 1 crossed in 2012. The boundary shifts as the solar wind changes.',
      'heliophysics/focus-areas/heliosphere'
    ],
    [
      'Oort Cloud',
      'Estimated inner edge',
      2000,
      'A distant shell of icy bodies may surround the Sun. We infer its existence from the paths of long-period comets.',
      'solar-system/oort-cloud'
    ],
    [
      'Outer reaches',
      'Possible outer edge',
      100000,
      'The Oort Cloud may extend this far. Its edge is uncertain, and no spacecraft has reached it.',
      'solar-system/oort-cloud'
    ]
  ];
  function link(a, i) {
    const target = anchors[i];
    a.href = target.href;
    a.target = target.target;
    a.rel = target.rel;
    a.onclick = (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      back();
      choose(i, e);
    };
  }
  let magnification = 1,
    startDistance = 0,
    startScale = 1;
  let outer = false,
    active = 3,
    buttons = [],
    positions = [],
    W,
    H,
    paused = still();
  const list = () => (outer ? beyond : planets);
  function time(au) {
    let s = Math.round(au * 499);
    if (s === 0) return 'Origin';
    if (s > 31557600) return (s / 31557600).toFixed(2) + ' years';
    if (s > 86400) return (s / 86400).toFixed(1) + ' days';
    if (s >= 3600) return Math.floor(s / 3600) + ' h ' + Math.floor((s % 3600) / 60) + ' min';
    return Math.floor(s / 60) + ' min ' + (s % 60) + ' s';
  }
  function select(i) {
    if (active !== i) magnify(1);
    active = i;
    let [name, type, au, fact, slug, app] = list()[i];
    buttons.forEach((b, j) => b.setAttribute('aria-pressed', i === j));
    $('name').textContent = name;
    $('fact').textContent = fact;
    $('type').textContent = (!outer && i > 0 && i < 9 ? '0' + i + '   /   ' : '') + type;
    $('unit').textContent = outer ? 'Reference distance' : 'Mean distance';
    $('distance').textContent = au ? au.toLocaleString('en-US') + ' AU' : '0 AU';
    $('light').textContent = time(au);
    $('science').href =
      'https://science.nasa.gov/' +
      slug +
      (slug.includes('/') || slug === 'moon' ? '/' : '/facts/');
    $('action').hidden = app === undefined;
    if (app !== undefined) {
      $('action').textContent = ['Enter YUTORI', 'Growing Together', 'Enter FINORA'][app] + ' →';
      link($('action'), app);
    }
    $('info').style.setProperty('--d', 100 * (outer ? Math.log10(au) / 5 : au / 30.07) + '%');
    const rail = $('chapter-rail');
    if (rail) {
      Array.from(rail.children).forEach((dot, j) => {
        dot.setAttribute('aria-current', j === i ? 'true' : 'false');
      });
    }
    draw();
    if (!paused)
      $('info').animate(
        [
          { opacity: 0.55, transform: 'translateY(4px)' },
          { opacity: 1, transform: 'translateY(0)' }
        ],
        { duration: 290 }
      );
  }
  function step(a) {
    const n = outer ? 5 : small() ? 9 : 10;
    select((active + a + n) % n);
  }
  $('prev').onclick = () => step(-1);
  $('next').onclick = () => step(1);
  element.onkeydown = (e) => {
    if (atlas.querySelector('dialog').open) return;
    if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      step(e.key === 'ArrowLeft' ? -1 : 1);
      buttons[active].focus({ preventScroll: true });
    }
  };

  const textures = {},
    seeded = () => {
      let n = 42;
      return () => (n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296;
    };
  const tilts = [-7, 0, 4, 23, 25, 3, -20, -82, 28, 5];
  let spin = 0;
  function globe(c, n, phase = 0) {
    let map = textures[planets[n][4]];
    if (!map) return;
    const cx = c.getContext('2d'),
      sz = c.width,
      R = sz / 4.4,
      S = (2 * R) | 0,
      half = sz / 2;
    cx.clearRect(0, 0, sz, sz);
    const disk = cx.createImageData(S, S),
      pixels = disk.data;
    const a = (tilts[n] * Math.PI) / 180,
      co = Math.cos(a),
      si = Math.sin(a);
    for (let i = 0; i < S; i++) {
      const y = (i + 0.5) / R - 1;
      for (let j = 0; j < S; j++) {
        const x = (j + 0.5) / R - 1,
          f = 1 - x * x - y * y;
        if (f < 0) continue;
        const z = Math.sqrt(f),
          u = x * co + y * si,
          v = y * co - x * si;
        let k =
          4 *
          ((((Math.asin(v) / Math.PI + 0.5) * map.h) | 0) * map.w +
            ((((Math.atan2(u, z) / tau + (n === 3 ? 0.65 : 0.5) + phase) % 1) * map.w) | 0));
        const l = (i * S + j) * 4,
          d = Math.max(0, -0.76 * x - 0.15 * y + 0.63 * z),
          lum = n === 0 ? 1.18 : 0.028 + 1.1 * Math.pow(d, 0.72);
        // Per-body atmospheric limb colors (Sun, Mercury & Moon have no blue rim).
        const rimColor =
          n === 3
            ? [122, 198, 255]
            : n === 4
              ? [214, 134, 96]
              : n === 2
                ? [242, 222, 182]
                : n === 7
                  ? [160, 228, 235]
                  : n === 8
                    ? [98, 152, 255]
                    : n === 5 || n === 6
                      ? [230, 210, 178]
                      : [0, 0, 0];
        const scatter = n === 0 || n === 1 || n === 9 ? 0 : Math.pow(1 - z, 3.2) * Math.max(0.05, d) * 0.34;
        for (let q = 0; q < 3; q++)
          pixels[l + q] = map.data[k + q] * lum + scatter * rimColor[q];
        if (n === 0) {
          // Restore rich authentic fiery golden-amber-orange Sun matching sun.webp.
          const limb = 0.72 + 0.28 * Math.pow(z, 0.6);
          pixels[l] = Math.min(255, pixels[l] * 1.28 * limb);
          pixels[l + 1] = Math.min(255, pixels[l + 1] * 0.85 * limb);
          pixels[l + 2] = Math.min(255, pixels[l + 2] * 0.48 * limb);
        }
        pixels[l + 3] = 255;
      }
    }
    const rings = (front) => {
      cx.save();
      cx.translate(half, half);
      cx.rotate(a);
      const rand = seeded();
      for (let j = 0; j < 310; j++) {
        const r = R * (1.22 + (0.86 * j) / 310);
        if ((j > 192 && j < 211) || (j > 277 && j < 282)) continue;
        cx.beginPath();
        cx.ellipse(0, 0, r, r * 0.26, 0, front ? 0 : Math.PI, front ? Math.PI : tau);
        cx.lineWidth = R * 0.009;
        cx.strokeStyle = 'rgba(232,219,197,' + (0.09 + rand() * 0.55) * (j < 41 ? 0.36 : 1) + ')';
        cx.stroke();
      }
      cx.restore();
    };
    if (n === 6) rings(false);
    const tmp = document.createElement('canvas');
    tmp.width = tmp.height = S;
    tmp.getContext('2d').putImageData(disk, 0, 0);
    if (n === 0) {
      const corona = cx.createRadialGradient(half, half, R * 0.96, half, half, R * 1.48);
      corona.addColorStop(0, 'rgba(255,214,126,0.44)');
      corona.addColorStop(0.35, 'rgba(255,140,38,0.14)');
      corona.addColorStop(1, 'rgba(0,0,0,0)');
      cx.fillStyle = corona;
      cx.fillRect(0, 0, sz, sz);
    } else if (n === 3) {
      // Sunlit-only subtle Rayleigh blue rim glow on Earth in Atlas.
      const air = cx.createRadialGradient(half - R * 0.08, half - R * 0.02, R * 0.96, half, half, R * 1.08);
      air.addColorStop(0, 'rgba(182,226,255,0.4)');
      air.addColorStop(0.45, 'rgba(64,148,238,0.14)');
      air.addColorStop(1, 'rgba(0,0,0,0)');
      cx.save();
      cx.beginPath();
      cx.arc(half, half, R * 1.1, Math.PI * 0.45, Math.PI * 1.6);
      cx.lineTo(half, half);
      cx.closePath();
      cx.clip();
      cx.fillStyle = air;
      cx.fillRect(0, 0, sz, sz);
      cx.restore();
    }
    cx.drawImage(tmp, half - R, half - R);
    if (n === 6) rings(true);
  }
  function cosmos() {
    const root = $('space');
    buttons.forEach((b) => b.remove());
    buttons = list().map(([name], i) => {
      let b = document.createElement('button');
      b.id = 'b' + i;
      b.className =
        'body' +
        (outer ? ' far' : i === 9 ? ' moon' : i > 4 ? ' outer' : '') +
        ((outer ? i % 2 : [2, 4, 6, 8].includes(i)) ? ' high' : '');
      let c = document.createElement('canvas'),
        label = document.createElement('span');
      label.textContent = name;
      b.append(c, label);
      c.width = c.height = outer ? 200 : i === 0 ? 860 : [3, 5, 6].includes(i) ? 520 : 320;
      if (!outer || !i) globe(c, outer ? 8 : i);
      else {
        c.style.width = c.style.height = '14px';
        c.style.borderRadius = '50%';
        c.style.background = '#ffe5b2';
        c.style.boxShadow = '0 0 12px 4px #ffc56c88';
      }
      c.style.animationDelay = -i * 1.37 + 's';
      b.onclick = () => select(i);
      root.append(b);
      return b;
    });
    $('guide').textContent = outer
      ? 'Follow sunlight to the edge of the Sun’s reach.'
      : 'Choose a world to see how long sunlight takes to reach it.';
    $('note').textContent = outer
      ? small()
        ? 'Illustrative distances · Limits estimated'
        : 'Log distance · Outer limits estimated'
      : 'Illustration · Sizes and spacing adjusted';
    $('near').setAttribute('aria-pressed', !outer);
    $('far').setAttribute('aria-pressed', outer);
    const rail = $('chapter-rail');
    if (rail) {
      rail.innerHTML = '';
      list().forEach(([name, , , , , app], i) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.title = name;
        dot.setAttribute('aria-label', 'Focus ' + name);
        if (app !== undefined) {
          dot.className = 'is-world';
          dot.style.setProperty('--dot', ['#ffc567', '#79d3fa', '#f1c997'][app]);
        }
        dot.onclick = () => select(i);
        rail.append(dot);
      });
    }
    layout();
    select(active);
  }
  function change(value) {
    if (value !== outer) {
      magnify(1);
      outer = value;
      active = outer ? 1 : 3;
      cosmos();
    }
  }
  $('near').onclick = () => change(false);
  $('far').onclick = () => change(true);
  function layout() {
    if (outer)
      $('note').textContent = small()
        ? 'Illustrative distances · Limits estimated'
        : 'Log distance · Outer limits estimated';
    W = $('space').clientWidth;
    H = $('space').clientHeight;
    const mobile = small(),
      s = mobile ? Math.min(W, 420, H * 0.99) : Math.min(W, 1500, H * 3.55);
    const xs = [-0.026, 0.134, 0.204, 0.286, 0.361, 0.536, 0.715, 0.86, 0.953, 0.32],
      ys = [0.493, 0.61, 0.36, 0.545, 0.305, 0.443, 0.59, 0.32, 0.56, 0.404];
    const px = [0.012, 0.156, 0.27, 0.258, 0.167, 0.76, 0.788, 0.777, 0.815, 0.5],
      py = [0.168, 0.43, 0.562, 0.707, 0.874, 0.156, 0.39, 0.601, 0.81, 0.5];
    const sizes = mobile
      ? [0.3, 0.05, 0.086, 0.116, 0.064, 0.18, 0.145, 0.116, 0.113, 0.032]
      : [0.223, 0.023, 0.041, 0.055, 0.031, 0.116, 0.083, 0.056, 0.055, 0.013];
    positions = buttons.map((b, i) => {
      const t =
        outer &&
        (mobile
          ? [0, 0.205, 0.41, 0.68, 1][i]
          : Math.log(list()[i][2] / 30) / Math.log(100000 / 30));
      let x = W * (mobile ? px[i] : xs[i]),
        y = H * (mobile ? py[i] : ys[i]),
        d = s * sizes[i];
      if (outer) {
        x = W * (mobile ? 0.224 : 0.1 + 0.79 * t);
        y = H * (mobile ? 0.115 + 0.77 * t : 0.5);
        d = i === 0 ? (mobile ? 44 : Math.min(W * 0.046, 64)) : 44;
      }
      if (!outer && i === 9) {
        x = W * xs[3] + s * 0.042;
        y = H * ys[3] - s * 0.046;
      }
      b.style.cssText =
        'left:' +
        x +
        'px;top:' +
        y +
        'px;width:' +
        Math.max(d, 44) +
        'px;height:' +
        Math.max(d, 44) +
        'px';
      if (!outer || i === 0) b.firstChild.style.width = b.firstChild.style.height = d * 2.2 + 'px';
      if (!outer && i === 9) b.disabled = mobile;
      return { x, y, d };
    });
    const c = $('orbits');
    c.width = W * 2;
    c.height = H * 2.56;
    draw();
  }
  function draw() {
    if (!positions.length) return;
    const ctx = $('orbits').getContext('2d'),
      rand = seeded(),
      mob = small();
    ctx.setTransform(2, 0, 0, 2, 0, H * 0.28);
    ctx.clearRect(0, -0.14 * H, W, 1.28 * H);
    let sun = positions[0],
      p = positions[active];
    function glow(x, y, r, color) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < W * 0.65; i++) {
      ctx.fillStyle = 'rgba(220,233,255,' + rand() * 0.74 + ')';
      ctx.beginPath();
      ctx.arc(W * rand(), H * (rand() * 1.2 - 0.1), rand() ** 4 * 1.36 + 0.25, 0, tau);
      ctx.fill();
    }
    if (outer) {
      const origin = mob ? sun.y : sun.x,
        end = mob ? positions[4].y : positions[4].x;
      const coord = (f) =>
        mob ? [sun.x, origin + (end - origin) * f] : [origin + (end - origin) * f, sun.y];
      for (let i = 0; i < 2600; i++) {
        const t =
            i < 1050
              ? rand() * (mob ? 0.247 : 0.064)
              : mob
                ? 0.68 + rand() * 0.32
                : 0.49 + rand() * 0.51,
          [x, y] = coord(t),
          width = (i < 1050 ? 0.09 : 0.27) * (mob ? W : H);
        ctx.fillStyle = i < 1050 ? '#f4cea972' : '#c2dff84e';
        ctx.beginPath();
        const k = rand() * width * (rand() - 0.5) * 2;
        ctx.arc(x + (mob ? k : 0), y + (mob ? 0 : k), rand() * 1.35, 0, tau);
        ctx.fill();
      }
      const q = positions[2];
      ctx.strokeStyle = '#89ddff75';
      ctx.beginPath();
      ctx.arc(sun.x, sun.y, Math.hypot(q.x - sun.x, q.y - sun.y), 0, tau);
      ctx.stroke();
      glow(q.x, q.y, 110, '#5aa9ff50');
      ctx.beginPath();
      ctx.moveTo(sun.x, sun.y);
      ctx.lineTo(...coord(1));
      ctx.strokeStyle = '#ffffff42';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(sun.x, sun.y);
      ctx.lineTo(p.x, p.y);
      ctx.strokeStyle = '#f8c274';
      ctx.stroke();
      glow(p.x, p.y, 85, '#f6b85866');
      return;
    }
    glow(sun.x, sun.y, sun.d * 1.25, 'rgba(255,244,220,0.34)');
    glow(sun.x, sun.y, sun.d * 0.72, 'rgba(255,250,236,0.58)');
    const dist = (b) =>
      Math.hypot((b.x - sun.x) * (mob ? 0.61 : 1), (b.y - sun.y) * (mob ? 1 : 0.78));
    const arc = (r, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.ellipse(sun.x, sun.y, r / (mob ? 0.61 : 1), r / (mob ? 1 : 0.78), 0, 0, tau);
      ctx.stroke();
    };
    if (!mob) {
      for (let i = 1; i <= 8; i++)
        arc(dist(positions[i]), i === active ? '#fcd8938a' : '#b3d7ff38');
      const radius = W * 0.461;
      for (let i = 0; i < 1450; i++) {
        const a = (rand() - 0.5) * 1.44,
          r = radius + (rand() + rand() - 1) * W * 0.019,
          xx = sun.x + Math.cos(a) * r,
          yy = sun.y + (Math.sin(a) * r) / 0.78;
        ctx.fillStyle = 'rgba(211,194,177,' + (0.1 + rand() * 0.5) + ')';
        ctx.beginPath();
        ctx.ellipse(xx, yy, 0.35 + rand() * 1.5, 0.35 + rand() * 0.84, a * 4, 0, tau);
        ctx.fill();
      }
      ctx.textAlign = 'center';
      ctx.font = '10px system-ui';
      ctx.fillStyle = '#c9c3bc';
      ctx.fillText('Asteroid belt', W * 0.413, H * 0.9);
    } else {
      for (const i of [1, 2, 3, 4, 6, 8]) arc(dist(positions[i]), '#b9d4f729');
    }
    glow(p.x, p.y, p.d * 1.42, '#ffd48840');
  }
  function showMotion() {
    $('shell').classList.toggle('paused', paused);
    $('motion').setAttribute('aria-label', paused ? 'Play rotation' : 'Pause rotation');
    $('motion').title = $('motion').getAttribute('aria-label');
    $('motion').innerHTML =
      '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="' +
      (paused ? 'M4 2L14 8L4 14Z' : 'M4 3h2.5v10H4ZM10 3h2.5v10H10Z') +
      '"/></svg>';
  }

  showMotion();
  cosmos();
  const resizeAtlas = () => {
    if (small() && active === 9) select(3);
    layout();
  };
  for (const [key, url] of Object.entries(sources)) {
    const img = new Image();
    img.onload = () => {
      let c = document.createElement('canvas');
      c.width = 1024;
      c.height = 512;
      let ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, 1024, 512);
      textures[key] = { data: ctx.getImageData(0, 0, 1024, 512).data, w: 1024, h: 512 };
      buttons.forEach((b, i) => {
        if (list()[i][4] === key) globe(b.firstChild, outer ? 8 : i);
      });
    };
    img.src = url;
  }
  new ResizeObserver(() => {
    if (!element.hidden) resizeAtlas();
  }).observe($('space'));
  const turns = planets.map(() => 0);

  let raf = 0,
    lastPaint = 0,
    cursor = 0;
  const dust = starStream($('dust'));
  function tick(now) {
    if (paused || element.hidden || document.hidden) return;
    raf = requestAnimationFrame(tick);
    if (now - lastPaint < 33) return;
    lastPaint = now;
    dust(now, W, H);
    // Moving light traces the outward journey. The travel time label stays in real units.
    const beam = $('dust').getContext('2d');
    const from = positions[0],
      to = positions[active];
    if (outer || active) {
      const progress = (now % 4600) / 4600;
      beam.save();
      beam.shadowBlur = 9;
      beam.shadowColor = '#ffbd65';
      for (let j = 0; j < 24; j++) {
        const f = progress - j * 0.003;
        if (f < 0) break;
        beam.globalAlpha = (1 - j / 24) * Math.sin(f * Math.PI);
        beam.fillStyle = '#ffebba';
        beam.beginPath();
        beam.arc(from.x + (to.x - from.x) * f, from.y + (to.y - from.y) * f, 2 - j / 16, 0, tau);
        beam.fill();
      }
      beam.restore();
    }
    if (outer) {
      if (cursor++ % 5 === 0) globe(buttons[0].firstChild, 8, (turns[8] += 0.001));
      return;
    }
    // Cycle small batches to avoid projecting every surface on every frame.
    const i = cursor++ % 10;
    if (i !== active && i !== 9) globe(buttons[i].firstChild, i, (turns[i] += 0.002));
    if (cursor % 3 === 0) globe(buttons[active].firstChild, active, (turns[active] += 0.00085));
  }
  function schedule() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(tick);
  }
  document.addEventListener('visibilitychange', schedule);
  $('motion').onclick = () => {
    paused = !paused;
    showMotion();
    schedule();
  };
  // Use two fingers to inspect the selected globe, or double click it.

  function magnify(value) {
    magnification = Math.max(1, Math.min(2.2, value));
    buttons.forEach((b, i) => {
      b.style.zIndex = i === active && magnification > 1 ? '3' : '';
      b.firstChild.style.transform = i === active ? 'scale(' + magnification + ')' : '';
    });
  }
  $('space').ondblclick = () => magnify(magnification === 1 ? 1.55 : 1);
  const separation = (e) =>
    Math.hypot(
      e.touches[0].clientX - e.touches[1].clientX,
      e.touches[0].clientY - e.touches[1].clientY
    );
  $('space').addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length === 2) {
        startDistance = separation(e);
        startScale = magnification;
      }
    },
    { passive: true }
  );
  $('space').addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length !== 2 || !startDistance) return;
      if (e.cancelable) e.preventDefault();
      magnify((startScale * separation(e)) / startDistance);
    },
    { passive: false }
  );
  let startX, lastWheelAt = 0;
  $('space').addEventListener(
    'wheel',
    (e) => {
      if (atlas.querySelector('dialog').open || e.ctrlKey || e.metaKey) return;
      const dy = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(dy) < 18) return;
      const now = Date.now();
      if (now - lastWheelAt < 340) return;
      lastWheelAt = now;
      if (e.cancelable) e.preventDefault();
      step(dy > 0 ? 1 : -1);
    },
    { passive: false }
  );
  $('space').addEventListener(
    'touchstart',
    (e) => {
      startX = e.touches.length === 1 ? e.touches[0].clientX : null;
    },
    { passive: true }
  );
  $('space').addEventListener('touchend', (e) => {
    if (startX === null) return;
    const dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 60) step(dx < 0 ? 1 : -1);
    startX = null;
  });
  return () => {
    if (still()) paused = true;
    showMotion();
    atlas.querySelectorAll('nav a').forEach((a) => link(a, Number(a.dataset.link)));
    layout();
    select(active);
    schedule();
    $('back').focus({ preventScroll: true });
  };
}
