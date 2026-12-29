// One shared shot list keeps the captions and the camera in sync. Each
// viewing follows a different thread from the same eclipse back to Today.
const openingStories = [
  {
    id: 'light',
    lines: [
      'Quiet stillness. Then, a single edge of light.',
      'Sunlight reaches our world and every orbiting neighbour.',
      'We live inside one calm, spinning neighbourhood.',
      'Pulling back, our Sun joins billions of stars.',
      'Across 2.5 million light-years, Andromeda drifts near.',
      'Beyond, countless islands of light fill the dark.',
      'Now, we return home — to make room for life.'
    ]
  },
  {
    id: 'gravity',
    lines: [
      'Every orbit begins in stillness and balance.',
      'One star holds Earth, Saturn, and every world in motion.',
      'Each planet turns along its own quiet path.',
      'Together, they circle the heart of the Milky Way.',
      'Gravity draws our galaxy and Andromeda gracefully closer.',
      'Across the wider universe, light bends and gathers.',
      'Everything returns — right here, to your world.'
    ]
  },
  {
    id: 'home',
    lines: [
      'First light wakes out of the quiet dark.',
      'Around our Sun, every world keeps its own rhythm.',
      'Earth, Saturn, and distant worlds move as one.',
      'From afar, our entire home becomes one golden dot.',
      'Andromeda mirrors us across the velvet deep.',
      'Every speck of light holds a story of its own.',
      'Step back inside — your universe is waiting.'
    ]
  }
];

// Count only full flights. Blocked storage still allows varied replays.
let nextStory = Math.floor(Math.random() * openingStories.length);
function chooseOpening() {
  const key = 'yutori.opening.next';
  let index = nextStory;
  try {
    const saved = Number(localStorage.getItem(key));
    if (Number.isInteger(saved) && saved >= 0 && saved < openingStories.length) index = saved;
  } catch {}
  nextStory = (index + 1) % openingStories.length;
  try {
    localStorage.setItem(key, String(nextStory));
  } catch {}
  return openingStories[index];
}

function cinematicEntry(button, dialog, still, finish) {
  const controls = [...dialog.querySelectorAll('header, #fact')];
  let duration,
    revealSeconds,
    cues,
    story,
    paused = false,
    voyage;
  const chapter = dialog.querySelector('#chapter'),
    pause = dialog.querySelector('#pause-flight'),
    soundFlight = dialog.querySelector('#sound-flight');
  pause.onclick = () => {
    paused = !paused;
    pause.toggleAttribute('data-paused', paused);
    pause.setAttribute('aria-label', paused ? 'Resume flight' : 'Pause flight');
    spaceAudio?.pause(paused);
    last = 0;
    refresh();
  };
  const title = document.createElement('span');
  const counter = document.createElement('small');
  // Cues follow the shot, not network progress. The short route keeps just two.
  const short = [
    [0, 'Solar eclipse'],
    [4, 'Entering YUTORI']
  ];
  const shots = [
    [0, 'First light', 'First light'],
    [5.5, 'Awakening orbit', 'Our living Sun'],
    [14, 'Solar system', 'Around the Sun'],
    [24, 'The Milky Way', 'Across the Milky Way'],
    [35, 'Andromeda', 'To Andromeda'],
    [43, 'Wider universe', 'The wider universe'],
    [49.5, 'Coming home', 'Inside the universe']
  ];
  button.setAttribute('aria-label', 'Enter YUTORI');
  title.setAttribute('aria-hidden', 'true');
  counter.setAttribute('aria-hidden', 'true');
  button.replaceChildren(title, counter);
  let active = false,
    age = 0;
  function updateLabel() {
    const progress = age / duration;
    const now = age;
    let index = cues.length - 1;
    while (index > 0 && now < cues[index][0]) index--;
    const [at, line, heading] = cues[index];
    const remaining = (cues[index + 1]?.[0] ?? duration) - now;
    chapter.hidden = !heading;
    if (heading) {
      if (chapter.lastElementChild.textContent !== story.lines[index]) {
        chapter.firstElementChild.textContent = heading;
        chapter.lastElementChild.textContent = story.lines[index];
      }
      chapter.style.opacity = ease(Math.min(now - at, remaining) / 0.33);
    }
    const count = Math.ceil(line.length * clamp(Math.min((now - at) / 0.66, remaining / 0.45)));
    const text = line.slice(0, Math.max(1, count));
    const clock = Math.ceil(duration - age) + 's';
    if (text !== title.textContent) title.textContent = text;
    if (counter.textContent !== clock) counter.textContent = clock;
    button.style.setProperty('--p', progress.toFixed(3));
  }
  function start(seconds) {
    duration = [8, 15, 30, 60].includes(Number(seconds)) ? Number(seconds) : 60;
    story = duration === 8 ? null : chooseOpening();
    dialog.dataset.story = story?.id || 'short';
    // Fast, graceful opening reveal (no idle staring at an empty Sun).
    revealSeconds = duration === 8 ? 3.6 : Math.round(duration * 0.16);
    cues = story
      ? shots.map(([at, line, heading]) => [at * (duration / 60), line, heading])
      : short;
    paused = false;
    pause.hidden = false;
    if (soundFlight) soundFlight.hidden = false;
    pause.removeAttribute('data-paused');
    pause.setAttribute('aria-label', 'Pause flight');
    active = true;
    age = 0;
    dialog.setAttribute('data-diving', '');
    for (const node of controls) node.inert = true;
    button.hidden = false;
    button.title = 'Enter YUTORI now · Esc to skip';
    updateLabel();
    button.onclick = finish;
    refresh();
  }
  // Lightweight cached particle-accumulation overlay for the final reveal into Today.
  let gatherCanvas = null,
    gatherParticles = null,
    gatherSprites = null;
  function ensureGather() {
    if (gatherCanvas) return;
    gatherCanvas = document.createElement('canvas');
    gatherCanvas.id = 'gather-veil';
    gatherCanvas.setAttribute('aria-hidden', 'true');
    gatherCanvas.style.cssText =
      'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2147483000';
    document.body.append(gatherCanvas);
    const rng = random(2026 + Math.floor(Math.random() * 9999));
    gatherSprites = ['255,248,228', '255,214,136', '196,222,255', '255,232,196'].map((rgb) => {
      const sp = buffer(40),
        gc = sp.getContext('2d');
      halo(gc, 20, 20, 20, rgb, 0.36);
      halo(gc, 20, 20, 8, rgb, 0.78);
      disc(gc, 20, 20, 1.35, '#fffef8');
      return sp;
    });
    const count = innerWidth < 640 ? 180 : 320;
    gatherParticles = Array.from({ length: count }, (_, i) => {
      const inner = i % 3 === 0;
      const ang = rng() * TAU;
      const startDist = inner ? 0.24 + rng() * 0.42 : 0.48 + rng() * 0.62;
      const swirl = (rng() < 0.5 ? -1 : 1) * (inner ? 0.8 + rng() * 1.15 : 0.4 + rng() * 0.85);
      const delay = inner ? 0.04 + rng() * 0.26 : rng() * 0.22;
      const speed = inner ? 0.46 + rng() * 0.28 : 0.5 + rng() * 0.3;
      const settleDist = 0.02 + rng() ** 1.6 * (inner ? 0.14 : 0.26);
      const outDir = ang + swirl * 0.9 + (rng() - 0.5) * 0.55;
      return {
        inner,
        ang,
        startDist,
        settleDist,
        swirl,
        delay,
        speed,
        outDir,
        size: inner ? 3 + rng() ** 2 * 9.5 : 2.6 + rng() ** 2.4 * 11,
        color: i % 6 === 0 ? 2 : i % 3 === 0 ? 1 : i % 2 === 0 ? 3 : 0,
        tw: rng() * TAU
      };
    });
  }
  function paintGather(u) {
    ensureGather();
    const q = Math.min(devicePixelRatio || 1, 1.5);
    const w = innerWidth,
      h = innerHeight;
    const cw = Math.ceil(w * q),
      ch = Math.ceil(h * q);
    if (gatherCanvas.width !== cw || gatherCanvas.height !== ch) {
      gatherCanvas.width = cw;
      gatherCanvas.height = ch;
    }
    const c = gatherCanvas.getContext('2d');
    c.setTransform(q, 0, 0, q, 0, 0);
    c.clearRect(0, 0, w, h);
    // Center the golden gathering heart right inside YUTORI's lotus mandala!
    const cx = w * 0.5,
      cy = h * 0.47;
    const span = Math.hypot(w, h) * 0.58;
    const lightTheme =
      document.documentElement.dataset.theme === 'light' ||
      document.body.classList.contains('light');
    c.save();

    // Soft translucent dawn bridge (gentle, never muddy brownish haze over dark themes).
    const bridge = Math.pow(ease(u / 0.48), 1.4) * (1 - ease((u - 0.52) / 0.48));
    if (bridge > 0.008) {
      const wash = c.createRadialGradient(cx, cy, 0, cx, cy, span * (0.4 + 0.62 * ease(u / 0.72)));
      const alpha = bridge * (lightTheme ? 0.48 : 0.22);
      wash.addColorStop(0, 'rgba(255,240,206,' + alpha.toFixed(3) + ')');
      wash.addColorStop(0.45, 'rgba(218,226,246,' + (alpha * 0.36).toFixed(3) + ')');
      wash.addColorStop(1, 'rgba(186,204,236,0)');
      c.fillStyle = wash;
      c.fillRect(0, 0, w, h);
    }

    c.globalCompositeOperation = 'lighter';
    // Living golden heart swelling softly as starlight gathers, then exhaling across the page.
    const swell = Math.pow(ease(u / 0.52), 1.6) * (1 - ease((u - 0.54) / 0.46));
    if (swell > 0.01) {
      halo(c, cx, cy, span * (0.09 + 0.28 * swell), '255,218,152', swell * 0.42);
      halo(c, cx, cy, span * (0.035 + 0.095 * swell), '255,248,228', swell * 0.72);
    }

    // Whisper-fine expanding light halo marking the exact moment Today breathes open.
    const ripple = clamp((u - 0.48) / 0.46);
    if (ripple > 0 && ripple < 1) {
      const rr = span * (0.04 + ease(ripple) * 0.76);
      const ra = Math.sin(Math.PI * ripple) ** 1.45 * 0.16;
      c.strokeStyle = 'rgba(255,238,204,' + ra.toFixed(3) + ')';
      c.lineWidth = 1.2 - ripple * 0.75;
      c.beginPath();
      c.arc(cx, cy, rr, 0, TAU);
      c.stroke();
    }

    // Organic gather -> coalesce -> exhale as firefly-like particles release across Today.
    const exhale = ease((u - 0.54) / 0.46);
    const fadeOut = 1 - ease((u - 0.68) / 0.32);
    for (let i = 0; i < gatherParticles.length; i++) {
      const p = gatherParticles[i];
      const local = clamp((u - p.delay) / p.speed);
      // Quintic easing gives soft magnetic deceleration as light arrives at the heart.
      const pull = local * local * local * (local * (local * 6 - 15) + 10);
      let r, a, alpha;
      if (exhale < 0.001) {
        r = span * (p.startDist + (p.settleDist - p.startDist) * pull);
        a = p.ang + p.swirl * pull;
        alpha = ease(local / 0.2) * (0.4 + 0.6 * pull);
      } else {
        const baseR = span * (p.startDist + (p.settleDist - p.startDist) * pull);
        const burst = Math.pow(exhale, 0.85);
        r = baseR + burst * span * (0.28 + 0.6 * p.startDist);
        a = p.ang + p.swirl * pull + burst * (p.outDir - p.ang) * 0.38;
        alpha = fadeOut * (0.25 + 0.75 * (1 - burst * 0.65));
      }
      const x = cx + cos(a) * r;
      const y = cy + sin(a) * r;
      if (alpha < 0.02) continue;
      // Curved silky comet trail while accelerating inward toward the glowing center.
      if (exhale < 0.08 && pull > 0.05 && pull < 0.96) {
        const prevPull = Math.max(0, pull - 0.085);
        const prevR = span * (p.startDist + (p.settleDist - p.startDist) * prevPull);
        const prevA = p.ang + p.swirl * prevPull;
        const px = cx + cos(prevA) * prevR;
        const py = cy + sin(prevA) * prevR;
        const g = c.createLinearGradient(px, py, x, y);
        g.addColorStop(0, 'rgba(255,232,184,0)');
        g.addColorStop(1, 'rgba(255,244,216,' + (alpha * 0.44).toFixed(3) + ')');
        c.strokeStyle = g;
        c.lineWidth = Math.max(0.65, p.size * 0.12);
        c.beginPath();
        c.moveTo(px, py);
        c.lineTo(x, y);
        c.stroke();
      }
      const twinkle = 0.7 + 0.3 * sin(u * 12 + p.tw);
      c.globalAlpha = alpha * twinkle;
      const sz = p.size * (0.72 + 0.42 * swell + 0.25 * exhale);
      c.drawImage(gatherSprites[p.color], x - sz, y - sz, sz * 2, sz * 2);
    }
    c.restore();
  }
  function clearGather() {
    if (gatherCanvas) {
      gatherCanvas.remove();
      gatherCanvas = gatherParticles = gatherSprites = null;
    }
  }
  function stop() {
    paused = false;
    pause.hidden = chapter.hidden = true;
    if (soundFlight) soundFlight.hidden = true;
    space.inert = false;
    voyage?.release();
    voyage = null;
    delete dialog.dataset.story;
    active = false;
    button.hidden = true;
    dialog.style.opacity = '';
    dialog.style.filter = '';
    dialog.removeAttribute('data-diving');
    document.body.style.removeProperty('--entry-copy');
    const dawn = dialog.querySelector('#dawn-veil');
    if (dawn) dawn.style.opacity = '0';
    clearGather();
    for (const node of controls) node.inert = false;
    space.style.transform = '';
    space.style.opacity = '';
    get('#scene').style.opacity = '';
    get('#light').style.opacity = '';
    get('#planets').style.opacity = '';
  }
  function advance(dt) {
    if (!active) return false;
    if (!paused) age += dt;
    if (typeof spaceAudio !== 'undefined') {
      const vt = (age / Math.max(1, duration)) * 30;
      if (vt < 3.0) spaceAudio.setMood('eclipse');
      else if (vt < 12.0) spaceAudio.setMood('solar');
      else if (vt < 24.5) spaceAudio.setMood('deep');
      else spaceAudio.setMood('orbit');
    }
    if (still() || age >= duration) {
      finish();
      return true;
    }
    updateLabel();
    // Magical light-particle accumulation reveal into YUTORI Today:
    // after diving back inside the living universe (49.5–55s), every particle
    // converges cleanly into YUTORI's lotus heart and opens Today.
    const handoff = duration === 8 ? 2.4 : Math.min(6.2, duration * 0.11);
    const remaining = duration - age;
    if (remaining <= handoff) {
      revealToday();
      const u = clamp(1 - remaining / handoff); // 0 -> 1
      // Keep cosmos gently present while light gathers, then dissolve smoothly into Today.
      const k = 1 - ease((u - 0.3) / 0.62);
      const smooth = k * k * k * (k * (k * 6 - 15) + 10); // quintic smootherstep
      dialog.style.opacity = String(smooth);
      document.body.style.setProperty('--entry-copy', String(ease((u - 0.38) / 0.56)));
      paintGather(u);
      // Gently breathe down the deep-space audio as you arrive at Today.
      if (typeof spaceAudio !== 'undefined') spaceAudio.fadeTo(0.18 + 0.82 * smooth, 1.4);
    }
    return false;
  }
  function compose(model, w, h, low, intro, hour = 7.55) {
    const p = age / duration;
    const approach = duration === 8 ? ease((p - 0.67) / 0.33) : 0;
    const sun = model.bodies[0];
    let scale = 1 + 0.02 * ease(p / 0.4) + 0.42 * approach ** 2;
    let tx = sin(TAU * p) * model.u * 0.008 * (1 - approach);
    let ty = 0;
    if (duration > 8) {
      const vt = p * 30;
      // 1. Out to Milky Way / Andromeda / wider universe: vt = 12.0 -> 24.5 (24s -> 49s)
      // 2. Return dive BACK INSIDE the living YUTORI universe: vt = 24.5 -> 30.0 (49s -> 60s)
      const toDeep = ease((vt - 11.4) / 2.2);
      const backHome = ease((vt - 23.6) / 2.6);
      const deepActive = toDeep * (1 - backHome);
      // Gentle living push-in as you step back inside the YUTORI universe at the end!
      scale += 0.16 * ease((vt - 25.0) / 5.0);
      const fgOpacity = 1 - deepActive;
      get('#scene').style.opacity = String(fgOpacity);
      get('#light').style.opacity = String(fgOpacity);
      const planetReveal = ease((intro - 0.62) / 0.38);
      get('#planets').style.opacity = String(planetReveal * fgOpacity);
      space.style.opacity = '1';
      // One unbroken drifting Milky Way #sky receding out, then gently welcoming you back in!
      const skyScale = 1.05 - 0.07 * deepActive + 0.03 * ease((vt - 25.0) / 5.0);
      sky.style.transform =
        'translate(' +
        (-tx * 0.35).toFixed(2) +
        'px,' +
        (-ty * 0.35).toFixed(2) +
        'px) scale(' +
        skyScale.toFixed(4) +
        ')';
    } else {
      sky.style.transform =
        'translate(' +
        (-tx * 0.35).toFixed(2) +
        'px,' +
        (-ty * 0.35).toFixed(2) +
        'px) scale(' +
        (1.04 / Math.max(1, scale) ** 0.35).toFixed(4) +
        ')';
    }
    space.style.transform =
      'translate(' + tx.toFixed(2) + 'px,' + ty.toFixed(2) + 'px) scale(' + scale.toFixed(4) + ')';
    if (duration > 8) {
      voyage ??= lightVoyage(dialog.querySelector('#passage'), story.id);
      const covered = voyage.draw(age, w, h, low, model, scene.weather, scale, tx, duration, hour);
      space.inert = covered || paused;
      if (covered) {
        get('#eclipse').style.opacity = '0';
        return true;
      }
    }
    stardust(age * 1000, w, h, sun, ease((p - 0.55) / 0.42), low);
  }
  return {
    start,
    stop,
    advance,
    compose,
    paused: () => paused,
    diving: () => active,
    // Single Earth lives continuously on #scene — never replaced by a duplicate close-up Earth!
    suppressEarth: () => false,
    coversMap: () => {
      if (!active || duration <= 8) return false;
      const vt = (age / duration) * 30;
      return vt > 13.6 && vt < 23.6;
    },
    progress: () => (active ? clamp(age / revealSeconds) : 0)
  };
}
