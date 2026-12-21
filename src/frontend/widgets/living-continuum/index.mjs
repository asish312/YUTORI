import { openSky } from './first-light.mjs';
import { landscape } from './landscape.mjs';
import { el, button, glyph } from '../../shared/ui/index.mjs';
import { formatDay } from '../../shared/presentation/index.mjs';

/**
 * Pure-procedural Living Continuum home surface for YUTORI Today.
 * Zero static AI-painted wallpapers, zero invisible hotspots, zero cartoons.
 *
 * Driven by three independent clocks:
 * - Cosmic Time: solar elevation / daylight / Moon phase (`clock`).
 * - Living Time: continuous WebGL2 FBM nebula & ambient particle drift.
 * - Personal Time: real accepted Activity_Config evidence (`signals`).
 */

/** @typedef {import('../../../contracts/api.mjs').Snapshot} Snapshot */
/** @typedef {import('../living-horizon/signals.mjs').LivingSignals} LivingSignals */

export function startFirstLight() {
  const canvas = document.getElementById('first-light');
  if (canvas instanceof HTMLCanvasElement && canvas.hidden) openSky(canvas);
}

/** @typedef {{daylight:number,phase:string,illumination:number,label:string,illustrative:boolean}} Sky */
/** @param {Sky} sky */
function skyLabel(sky) {
  return sky.phase + ' · Moon ' + Math.round(sky.illumination * 100) + '%';
}

/** @param {HTMLCanvasElement} canvas @param {HTMLCanvasElement} light @param {HTMLButtonElement} replay @param {HTMLElement[]} chips @param {LivingSignals} signals @param {number} daylight @param {'off'|'soft'|'full'} particles @param {AbortController} lifetime */
function mountProceduralField(
  canvas,
  light,
  replay,
  chips,
  signals,
  daylight,
  particles,
  lifetime
) {
  const overlay = light.getContext('2d');
  const prefs = document.documentElement.dataset;
  const economy = () =>
    prefs.quality === 'economy' || (prefs.quality === 'auto' && innerWidth < 600);
  const dust = particles === 'off' ? 0 : particles === 'soft' ? 0.4 : 1;
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  let gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: 'low-power'
  });
  let ctx = gl ? null : canvas.getContext('2d');
  /** @param {number} v */
  const clamp01 = (v) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
  const still = () => media.matches || document.documentElement.dataset.motion === 'false';

  let width = 1;
  let height = 1;
  let dpr = 1;
  let raf = 0;
  let lastMs = 0;
  let elapsed = 0;
  let disposed = false;
  let pointerX = 0;
  let pointerY = 0;
  let scrollDepth = 0;
  let pulse = 0;
  let lastBloom = document.documentElement.dataset.bloom || '';

  /** @typedef {{p:WebGLProgram,u:Record<string,WebGLUniformLocation|null>}} FieldProgram */
  /** @type {FieldProgram|null} */
  let bgProg = null;
  /** @type {FieldProgram|null} */
  let ptProg = null;
  /** @type {WebGLVertexArrayObject|null} */
  let emptyVao = null;

  function initGL(/** @type {WebGL2RenderingContext} */ gl) {
    /** @param {number} type @param {string} src */
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      if (!sh) throw Error('Shader creation failed');
      gl.shaderSource(sh, '#version 300 es\nprecision highp float;\n' + src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(sh) || 'Shader error');
      return sh;
    };
    /** @param {string} vs @param {string} fs */
    const program = (vs, fs) => {
      const p = gl.createProgram();
      if (!p) throw Error('Program creation failed');
      gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
      gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS))
        throw Error(gl.getProgramInfoLog(p) || 'Link error');
      /** @type {Record<string, WebGLUniformLocation|null>} */
      const u = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
        const info = gl.getActiveUniform(p, i);
        if (info) u[info.name] = gl.getUniformLocation(p, info.name);
      }
      return { p, u };
    };
    bgProg = program(
      `out vec2 vUv;
       void main(){
         vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
         vUv = p;
         gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
       }`,
      `in vec2 vUv;
       uniform float uTime, uAspect, uDaylight, uSleep, uHydration, uNourish, uScroll, uPulse;
       uniform vec2 uPointer;
       out vec4 outCol;

       float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
       float noise(vec2 p){
         vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
         return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
                    mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
       }
       float fbm(vec2 p){
         float v = 0.0, a = 0.5;
         mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
         for(int i=0;i<4;i++){ v += a * noise(p); p = m * p * 2.02 + 1.1; a *= 0.5; }
         return v;
       }
       void main(){
         vec2 uv = vUv * 2.0 - 1.0;
         vec2 s = vec2(uv.x * uAspect, uv.y) - uPointer * 0.06;
         float t = uTime * 0.032;
         float haze = fbm(s * 1.65 + vec2(t, -t * 0.35 + uScroll * 0.3));
         float veil = fbm(s * 2.0 - vec2(t * 0.55, t * 0.45) + haze * 1.05);
         float h = clamp(vUv.y, 0.0, 1.0);

         vec3 nightZenith = vec3(0.014, 0.022, 0.056);
         vec3 nightHorizon = vec3(0.042, 0.068, 0.145);
         vec3 dayZenith = vec3(0.046, 0.098, 0.205);
         vec3 dayHorizon = vec3(0.16, 0.26, 0.40);
         vec3 sky = mix(mix(nightHorizon, nightZenith, pow(h, 0.7)),
                        mix(dayHorizon, dayZenith, pow(h, 0.76)), uDaylight * 0.68);

         // Restrained sleep-clarity atmospheric stillness & nourishment core warmth
         float clarity = 0.76 + uSleep * 0.34;
         vec3 colA = vec3(0.16, 0.40 + uHydration * 0.14, 0.68);
         vec3 colB = vec3(0.58 + uNourish * 0.32, 0.23 + uNourish * 0.24, 0.61);
         vec3 nebula = colA * pow(smoothstep(0.32, 0.92, veil), 1.65) * 0.43 * clarity
                     + colB * pow(smoothstep(0.36, 0.94, haze), 1.85) * 0.23 * clarity;

         // Core gentle living glow behind central domain constellation
         float coreR = length(s - vec2(0.0, 0.04));
         float coreGlow = exp(-coreR * coreR * 2.4) * (0.14 + uNourish * 0.12 + uSleep * 0.06);
         float horizonRim = exp(-pow((h - 0.18) * 5.6, 2.0)) * (0.06 + uHydration * 0.1)
                          * (0.72 + 0.28 * sin(s.x * 4.5 - uTime * 0.55 + haze * 3.0));
         // Confirmed-write convergence ripple (triggers strictly on accepted new records)
         float pulseWave = exp(-pow((coreR - (1.0 - uPulse) * 1.9) * 4.8, 2.0)) * uPulse * 0.34;
         vec3 col = sky + nebula * (1.0 - h * 0.3) + mix(colB, colA, 0.45) * coreGlow
                  + vec3(0.46, 0.84, 0.94) * horizonRim
                  + vec3(0.96, 0.82, 0.52) * pulseWave;
         float grain = (hash(gl_FragCoord.xy + fract(uTime) * 19.0) - 0.5) * 0.011;
         outCol = vec4(max(col + grain, 0.0), 1.0);
       }`
    );
    ptProg = program(
      `uniform float uTime, uPixel, uMovement, uHydration, uDaylight, uScroll;
       uniform vec2 uPointer;
       out vec3 vCol;
       out float vAlpha;
       float hash(float n){ return fract(sin(n) * 43758.5453123); }
       void main(){
         float id = float(gl_VertexID);
         float hx = hash(id * 1.37 + 3.0);
         float hy = hash(id * 2.91 + 7.0);
         float hz = 0.22 + hash(id * 4.13 + 11.0) * 0.78;
         float pace = 0.003 + uMovement * 0.007;
         float x = fract(hx + uTime * pace * (0.3 + hz)) * 2.2 - 1.1;
         float y = fract(hy + sin(uTime * 0.24 + id * 0.13) * 0.014 + uScroll * 0.14 * hz) * 2.2 - 1.1;
         vec2 p = vec2(x, y) + uPointer * (1.0 - hz) * 0.075;
         gl_Position = vec4(p.x, p.y, 0.0, 1.0);
         float size = (0.95 + hz * 2.7 + uHydration * 0.35) * uPixel;
         gl_PointSize = clamp(size, 1.0, 6.0 * uPixel);
         float twinkle = 0.68 + 0.32 * sin(uTime * (0.8 + hx * 2.0) + id);
         vCol = mix(vec3(0.68, 0.86, 1.0), vec3(0.98, 0.88, 0.68), hash(id * 7.7));
         vAlpha = (0.16 + hz * 0.52) * twinkle * (1.0 - uDaylight * 0.35);
       }`,
      `in vec3 vCol; in float vAlpha; out vec4 outCol;
       void main(){
         vec2 q = gl_PointCoord * 2.0 - 1.0;
         float r2 = dot(q, q);
         if (r2 > 1.0) discard;
         float a = vAlpha * pow(1.0 - r2, 2.2);
         outCol = vec4(vCol * a, a);
       }`
    );
    emptyVao = gl.createVertexArray();
  }
  function prepareGL() {
    if (!gl) return;
    try {
      initGL(gl);
    } catch {
      // Leave Today usable even if this device rejects a shader.
      const fallback = canvas.cloneNode(false);
      if (fallback instanceof HTMLCanvasElement) {
        canvas.replaceWith(fallback);
        canvas = fallback;
        ctx = canvas.getContext('2d');
      }
      gl = null;
    }
  }
  prepareGL();
  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault();
      bgProg = ptProg = null;
      emptyVao = null;
    },
    { signal: lifetime.signal }
  );
  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      prepareGL();
      resize();
    },
    { signal: lifetime.signal }
  );

  const stars2d = Array.from({ length: 110 }, (_, i) => ({
    x: ((i * 73.17) % 100) / 100,
    y: ((i * 41.89) % 100) / 100,
    z: 0.25 + ((i * 19.3) % 75) / 100
  }));

  function resize() {
    width = Math.max(1, canvas.clientWidth || innerWidth);
    height = Math.max(1, canvas.clientHeight || innerHeight);
    dpr = Math.min(devicePixelRatio || 1, economy() ? 1 : prefs.quality === 'high' ? 2 : 1.5);
    light.width = Math.ceil(width * dpr);
    light.height = Math.ceil(height * dpr);
    overlay?.setTransform(dpr, 0, 0, dpr, 0, 0);
    canvas.width = Math.ceil(width * dpr);
    canvas.height = Math.ceil(height * dpr);
    if (gl) gl.viewport(0, 0, canvas.width, canvas.height);
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    onVis();
  }

  /** @param {number} ms */
  function render(ms) {
    raf = 0;
    if (
      disposed ||
      document.hidden ||
      document.documentElement.hasAttribute('data-universe-open') ||
      !canvas.isConnected
    ) {
      if (!canvas.isConnected) dispose();
      return;
    }
    const quiet = still();
    if (replay.disabled !== quiet) replay.disabled = quiet;
    // The opaque first half needs only the opening canvas.
    if (!quiet && document.querySelector('#first-light:not([hidden]):not([data-reveal])')) return;
    if (!quiet && lastMs && ms - lastMs < (economy() ? 48 : prefs.quality === 'high' ? 0 : 31)) {
      raf = requestAnimationFrame(render);
      return;
    }
    const dt = Math.min(0.18, lastMs ? (ms - lastMs) / 1000 : 0.016);
    lastMs = ms;
    if (!quiet) elapsed += dt;
    else pointerX = pointerY = pulse = 0;
    if (pulse > 0) pulse = Math.max(0, pulse - dt * 0.85);
    scrollDepth = Math.min(1, Math.max(0, scrollY / Math.max(height, 1)));

    if (gl && bgProg && ptProg) {
      gl.disable(gl.BLEND);
      gl.useProgram(bgProg.p);
      gl.bindVertexArray(emptyVao);
      gl.uniform1f(bgProg.u.uTime, prefs.organic === 'false' ? 0 : elapsed);
      gl.uniform1f(bgProg.u.uAspect, width / Math.max(1, height));
      gl.uniform1f(bgProg.u.uDaylight, prefs.sky === 'cinematic' ? 0.25 : clamp01(daylight));
      gl.uniform1f(bgProg.u.uSleep, clamp01(signals.sleep.intensity));
      gl.uniform1f(bgProg.u.uHydration, clamp01(signals.hydration.intensity));
      gl.uniform1f(bgProg.u.uNourish, clamp01(signals.nourishment.intensity));
      gl.uniform1f(bgProg.u.uScroll, scrollDepth);
      gl.uniform1f(bgProg.u.uPulse, quiet ? 0 : pulse);
      gl.uniform2f(bgProg.u.uPointer, pointerX, pointerY);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(ptProg.p);
      gl.uniform1f(ptProg.u.uTime, elapsed);
      gl.uniform1f(ptProg.u.uPixel, dpr);
      gl.uniform1f(ptProg.u.uMovement, clamp01(signals.movement.intensity));
      gl.uniform1f(ptProg.u.uHydration, clamp01(signals.hydration.intensity));
      gl.uniform1f(ptProg.u.uDaylight, prefs.sky === 'cinematic' ? 0.25 : clamp01(daylight));
      gl.uniform1f(ptProg.u.uScroll, scrollDepth);
      gl.uniform2f(ptProg.u.uPointer, pointerX, pointerY);
      const count =
        particles === 'off'
          ? 0
          : particles === 'soft'
            ? width < 700
              ? 120
              : 240
            : width < 700
              ? 280
              : 640;
      if (count > 0) gl.drawArrays(gl.POINTS, 0, count);
    } else if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, '#040814');
      grad.addColorStop(1, '#0b162e');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#dce8ff';
      const limit = particles === 'off' ? 0 : particles === 'soft' ? 48 : stars2d.length;
      for (let i = 0; i < limit; i++) {
        const s = stars2d[i];
        const px =
          ((s.x + elapsed * (0.006 + signals.movement.intensity * 0.01) * s.z) % 1) * width;
        const py = s.y * height;
        ctx.globalAlpha = 0.22 + s.z * 0.52;
        ctx.fillRect(px, py, 1 + s.z, 1 + s.z);
      }
      ctx.globalAlpha = 1;
    }
    if (overlay)
      landscape(
        overlay,
        width,
        height,
        elapsed,
        daylight,
        signals,
        chips,
        dust,
        quiet ? 0 : scrollDepth,
        quiet ? 0 : pulse
      );
    if (!quiet && !document.hidden) raf = requestAnimationFrame(render);
  }

  /** @param {PointerEvent} e */
  function onPointer(e) {
    pointerX = (e.clientX / Math.max(1, innerWidth)) * 2 - 1;
    pointerY = 1 - (e.clientY / Math.max(1, innerHeight)) * 2;
  }
  function onVis() {
    lastMs = 0;
    if (!document.hidden && !raf && !disposed) raf = requestAnimationFrame(render);
  }
  document.addEventListener(
    'skytime',
    (event) => {
      const sky = /** @type {CustomEvent<Sky>} */ (event).detail;
      const label = skyLabel(sky);
      if (replay.textContent !== label) {
        replay.textContent = label;
        replay.setAttribute('aria-label', label + ' · Replay First Light');
      }
      if (Math.abs(daylight - sky.daylight) > 0.002) {
        daylight = sky.daylight;
        onVis();
      }
    },
    { signal: lifetime.signal }
  );
  for (const chip of chips) {
    for (const type of ['pointerenter', 'pointerleave', 'focus', 'blur'])
      chip.addEventListener(type, onVis);
  }
  const bloomObserver = new MutationObserver(() => {
    if (!canvas.isConnected) return dispose();
    onVis();
    const next = document.documentElement.dataset.bloom || '';
    if (next && next !== lastBloom) {
      lastBloom = next;
      pulse = 1;
      if (!raf && !disposed && !document.hidden) raf = requestAnimationFrame(render);
    }
  });
  bloomObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-bloom', 'data-motion', 'data-route']
  });
  // Reduced motion can leave the animation loop idle when a new snapshot replaces Today.
  const removed = new MutationObserver(() => {
    if (!canvas.isConnected) dispose();
  });
  removed.observe(document.querySelector('main') || document.body, { childList: true });
  function dispose() {
    if (disposed) return;
    disposed = true;
    removed.disconnect();
    lifetime.abort();
    bloomObserver.disconnect();
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointermove', onPointer);
    document.removeEventListener('visibilitychange', onVis);
    document.removeEventListener('universechange', onVis);
    media.removeEventListener('change', onVis);
    if (gl) {
      if (bgProg) gl.deleteProgram(bgProg.p);
      if (ptProg) gl.deleteProgram(ptProg.p);
      if (emptyVao) gl.deleteVertexArray(emptyVao);
    }
  }

  document.addEventListener('firstlightreveal', onVis, { signal: lifetime.signal });
  document.addEventListener('firstlightend', onVis, { signal: lifetime.signal });
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', onPointer, { passive: true });
  document.addEventListener('visibilitychange', onVis);
  document.addEventListener('universechange', onVis);
  media.addEventListener('change', onVis);
  resize();
}

// Only today's owner-authorized snapshot can describe a current condition.
function readEcosystemData() {
  const host =
    /** @type {(HTMLElement & {worldDestination?:(key:string,intent:string)=>string})|null} */ (
      document.getElementById('living-universe')
    );
  const today = new Date().toISOString().slice(0, 10);
  let family = '',
    finora = '';
  try {
    if (document.documentElement.dataset.runtime === 'private' && host?.dataset.links) {
      const pulse = JSON.parse(decodeURIComponent(host.dataset.links))?.sky?.pulse;
      const care = pulse?.family;
      if (care?.updatedAt === today && typeof care.careDueSoon === 'boolean')
        family = care.careDueSoon ? 'Care soon' : 'Life Threads';
      const funds = pulse?.finora;
      if (funds?.updatedAt === today && ['calm', 'watch', 'review'].includes(funds.status))
        finora = String(funds.status);
    }
  } catch {
    /* A missing bridge leaves navigation usable. */
  }
  return { host, family, finora };
}

/**
 * @param {Snapshot} snapshot
 * @param {LivingSignals} signals
 * @param {{daylight:number,phase:string,illumination:number,label:string,illustrative:boolean}} sky
 * @param {(id:string)=>void} capture
 * @param {()=>void} desk
 * @param {()=>void} patterns
 * @param {()=>void} journal
 * @param {'off'|'soft'|'full'} [particles]
 */
export function livingContinuum(
  snapshot,
  signals,
  sky,
  capture,
  desk,
  patterns,
  journal,
  particles = 'full'
) {
  document.documentElement.setAttribute('data-revealed', '');
  const root = el('section', '', 'continuum');
  root.setAttribute('aria-label', 'Living Continuum');
  const canvas = el('canvas', '', 'continuum-canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const light = el('canvas', '', 'continuum-light');
  light.setAttribute('aria-hidden', 'true');
  root.append(canvas, light);

  const stage = el('div', '', 'continuum-stage');

  // Quiet top identity row inside the open field (day + real sky phase)
  const meta = el('div', '', 'continuum-meta');
  const replay = button(skyLabel(sky), startFirstLight, 'continuum-sky sky-replay');
  replay.title = 'Replay First Light';
  replay.setAttribute('aria-label', skyLabel(sky) + ' · Replay First Light');
  meta.append(
    el(
      'span',
      formatDay(snapshot.day, { weekday: 'long', month: 'long', day: 'numeric' }),
      'continuum-date'
    ),
    replay
  );

  // One calm hero intention + primary action
  const hero = el('div', '', 'continuum-hero');
  const title = el('h1', snapshot.intention || 'Make room for life.');
  const openCount = snapshot.tasks.filter((t) => t.status === 'OPEN').length;
  const sub = el(
    'p',
    signals.coverage.observed +
      ' of ' +
      signals.coverage.total +
      ' configured activities recorded' +
      (openCount ? ' · ' + openCount + ' open commitment' + (openCount === 1 ? '' : 's') : '')
  );
  const actions = el('div', '', 'continuum-actions');
  const canWrite = snapshot.writesEnabled && snapshot.day <= snapshot.today;
  const addBtn = button('+ Capture', () => capture(''), 'continuum-cta');
  addBtn.disabled = !snapshot.writesEnabled || (!snapshot.tasksEnabled && !canWrite);
  const galaxyBtn = button(
    'Galaxy',
    () => document.dispatchEvent(new Event('universeopen')),
    'continuum-link'
  );
  galaxyBtn.prepend(glyph('orbit'));
  actions.append(
    addBtn,
    button('Life Desk', desk, 'continuum-link'),
    button('Observatory', patterns, 'continuum-link'),
    button('Journal', journal, 'continuum-link'),
    galaxyBtn
  );
  hero.append(meta, title, sub, actions);

  // Orbiting configured Activity_Config domain chips (always discoverable & keyboard-accessible)
  const domainWrap = el('div', '', 'continuum-domains');
  domainWrap.setAttribute('role', 'list');
  domainWrap.setAttribute('aria-label', 'Configured life domains');
  const chips = [];
  for (const dom of signals.domains) {
    const chip = button(
      '',
      () => {
        root.dispatchEvent(new CustomEvent('inspect-domain', { bubbles: true, detail: dom.label }));
      },
      'continuum-domain' + (dom.observed === 0 ? ' is-unknown' : '')
    );
    chip.setAttribute('role', 'listitem');
    chip.style.setProperty('--dom-hue', String(dom.hue));
    chip.append(
      el('span', '', 'continuum-dot'),
      el('span', dom.label, 'continuum-dom-name'),
      el('small', dom.observed + '/' + dom.total, 'continuum-dom-count')
    );
    chips.push(chip);
    domainWrap.append(chip);
  }

  // Truthful environmental signal indicators (sleep, movement, water, meals)
  const sigRow = el('div', '', 'continuum-signals');
  sigRow.setAttribute('aria-label', 'Living world signals driven by accepted records');
  /** @type {[string, string, import('../living-horizon/signals.mjs').EnvironmentalChannel][]} */
  const defs = [
    ['Sleep', 'Clarity', signals.sleep],
    ['Movement', 'Current', signals.movement],
    ['Water', 'Shimmer', signals.hydration],
    ['Meals', 'Warmth', signals.nourishment]
  ];
  for (const [label, effect, ch] of defs) {
    const stateText = ch.missed ? 'Missed' : ch.zero ? '0' : ch.observed ? 'Recorded' : 'Unknown';
    const item = el('div', '', 'continuum-sig' + (ch.observed && !ch.missed ? ' is-lit' : ''));
    item.title = label + ' → atmosphere ' + effect.toLowerCase() + ' (' + stateText + ')';
    item.append(el('strong', label), el('small', stateText));
    sigRow.append(item);
  }

  // Quiet 3-layer Ecosystem Life Pulse (owner-only redacted bridge; zero amounts/notes)
  const lifetime = new AbortController();
  const { host, family, finora } = readEcosystemData();
  const ecosystem = el('div', '', 'continuum-pulse');
  ecosystem.setAttribute('aria-label', 'Connected life layers');
  /** @param {string} name @param {string} status @param {()=>void} action */
  const layer = (name, status, action) => {
    const pill = button('', action, 'continuum-pulse-item');
    pill.append(el('span', name), el('small', status));
    ecosystem.append(pill);
    return pill;
  };
  layer(
    'Action · YUTORI',
    signals.coverage.observed ? signals.coverage.observed + ' logged' : 'Life Desk',
    desk
  );
  /** @param {string} key @param {string} title @param {string} intent @param {string} label */
  function destination(key, title, intent, label) {
    const resolve = () => host?.worldDestination?.(key, intent);
    const pill = layer(title, resolve() ? label : 'Open Galaxy', () => {
      const url = resolve();
      if (!url) document.dispatchEvent(new Event('universeopen'));
      else window.open(url, '_blank', 'noopener,noreferrer');
    });
    function displayDestination() {
      const connected = !!resolve();
      const status = pill.querySelector('small');
      if (status) status.textContent = connected ? label : 'Open Galaxy';
      pill.title = connected ? 'Open ' + label + ' in a new tab' : 'Choose a destination in Galaxy';
    }
    displayDestination();
    host?.addEventListener('worldlinkschange', displayDestination, { signal: lifetime.signal });
  }
  destination(
    'family',
    'Meaning · GrowingTogether',
    family === 'Care soon' ? 'care' : 'threads',
    family || 'Life Threads'
  );
  destination(
    'finora',
    'Resources · FINORA',
    'review',
    finora ? finora[0].toUpperCase() + finora.slice(1) : 'Open FINORA'
  );

  // Quiet 1-line dismissible Transparent Context Lens (only when guide exists; collapsed by default)
  const guide = snapshot.guide;
  /** @type {HTMLElement|null} */
  let lensEl = null;
  if (guide && (guide.action || guide.goal)) {
    const lens = el('details', '', 'continuum-lens');
    const summary = el('summary', '', 'continuum-lens-summary');
    summary.append(
      el('span', guide.ai ? 'Gemini · Next step' : 'Next step', 'continuum-lens-tag'),
      el('span', guide.goal || guide.action, 'continuum-lens-text'),
      el('small', 'Why?', 'continuum-lens-why')
    );
    const body = el('div', '', 'continuum-lens-body');
    if (guide.why) body.append(el('p', guide.why, 'continuum-lens-reason'));
    if (guide.goal && guide.action) body.append(el('p', guide.action, 'continuum-lens-action'));
    const lensBtns = el('div', '', 'continuum-lens-btns');
    if (guide.activity && canWrite) {
      lensBtns.append(
        button('Log this', () => capture(guide.activity || ''), 'continuum-lens-cta')
      );
    }
    const dismiss = button('Dismiss', () => lens.remove(), 'continuum-lens-dismiss');
    lensBtns.append(dismiss);
    body.append(lensBtns);
    lens.append(summary, body);
    lensEl = lens;
  }

  // Clean 1-row quick-capture bar driven directly by configured snapshot.activities (no hardcoded items)
  const quick = el('div', '', 'continuum-quick');
  quick.setAttribute('role', 'group');
  quick.setAttribute('aria-label', 'Quick capture');
  const quickItems = snapshot.activities.slice(0, 5);
  for (const act of quickItems) {
    const logged = act.count > 0 && act.value !== null && act.value !== '';
    const qBtn = button(
      (logged ? '✦ ' : '+ ') + act.name,
      () => capture(act.id),
      'continuum-quick-pill' + (logged ? ' is-lit' : '')
    );
    qBtn.disabled = !canWrite;
    qBtn.title = logged ? act.name + ' recorded today' : 'Log ' + act.name;
    quick.append(qBtn);
  }
  const moreBtn = button('+ More', () => capture(''), 'continuum-quick-pill is-more');
  moreBtn.disabled = !canWrite;
  quick.append(moreBtn);

  stage.append(hero, domainWrap, sigRow, ecosystem);
  if (quickItems.length) stage.append(quick);
  if (lensEl) stage.append(lensEl);
  root.append(stage);

  mountProceduralField(canvas, light, replay, chips, signals, sky.daylight, particles, lifetime);
  return root;
}
