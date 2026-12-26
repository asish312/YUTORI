import { getWarpPortal } from './warp-portal.mjs';
import { landscape } from './landscape.mjs';
import { el, button, glyph } from '../../shared/ui/index.mjs';
import { taskContext, formatDay, formatValue } from '../../shared/presentation/index.mjs';

/**
 * Pure-procedural Living Continuum Sanctuary for YUTORI Today.
 * Minimalistic hidden world: open living sky on arrival, every detail tucked
 * cleanly inside collapsible glass orbs, a horizon nexus arc, and an on-demand
 * Flow drawer.
 */

/** @typedef {import('../../../contracts/api.mjs').Snapshot} Snapshot */
/** @typedef {import('../living-horizon/signals.mjs').LivingSignals} LivingSignals */
/** @typedef {import('./landscape.mjs').SkyState} SkyState */
/** @typedef {import('./landscape.mjs').CameraState} CameraState */
/** @typedef {import('./landscape.mjs').WaterRipple} WaterRipple */
/** @typedef {import('./landscape.mjs').EvidenceFlight} EvidenceFlight */

/** @param {SkyState} sky */
function skyLabel(sky) {
  const phaseName =
    sky.phase === 'dawn'
      ? 'Morning'
      : sky.phase === 'day'
        ? 'Daylight'
        : sky.phase === 'dusk'
          ? 'Twilight'
          : 'Night';
  return phaseName + ' · Moon ' + Math.round(sky.illumination * 100) + '%';
}

/** @param {number} v */
const clamp01 = (v) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));

/** @param {HTMLCanvasElement} canvas @param {HTMLCanvasElement} light @param {HTMLButtonElement} replay
 * @param {HTMLElement[]} orbs @param {LivingSignals} signals @param {SkyState} initialSky
 * @param {'off'|'soft'|'full'} particles @param {Snapshot['healthArc']} healthArc
 * @param {AbortController} lifetime @param {HTMLElement} root */
function mountProceduralField(
  canvas,
  light,
  replay,
  orbs,
  signals,
  initialSky,
  particles,
  healthArc,
  lifetime,
  root
) {
  const overlay = light.getContext('2d');
  const prefs = document.documentElement.dataset;
  const economy = () =>
    prefs.quality === 'economy' || (prefs.quality === 'auto' && innerWidth < 600);
  const dust = particles === 'off' ? 0 : particles === 'soft' ? 0.45 : 1;
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  let gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: 'low-power'
  });
  let ctx = gl ? null : canvas.getContext('2d');
  const still = () => media.matches || document.documentElement.dataset.motion === 'false';

  let width = 1,
    height = 1,
    dpr = 1,
    raf = 0,
    lastMs = 0,
    elapsed = 0,
    disposed = false,
    scrollDepth = 0,
    pulse = 0,
    sky = initialSky,
    lastBloom = document.documentElement.dataset.bloom || '';

  /** @type {CameraState} */
  const cam = { zoom: 1, tiltX: 0, tiltY: 0, pointerX: 0, pointerY: 0, pointerActive: false };
  let targetZoom = 1,
    targetTiltX = 0,
    targetTiltY = 0,
    lastRippleAt = 0;

  /** @type {WaterRipple[]} */
  const ripples = [];
  /** @type {EvidenceFlight[]} */
  const flights = [];
  /** @type {Array<{x:number,y:number}>} */
  const guideTrail = [];
  let guideX = innerWidth * 0.5;
  let guideY = innerHeight * 0.45;
  let guideTargetX = innerWidth * 0.5;
  let guideTargetY = innerHeight * 0.45;
  let guideFocused = false;
  let guideHoverEl = /** @type {HTMLElement|null} */ (null);

  /** @typedef {{p:WebGLProgram,u:Record<string,WebGLUniformLocation|null>}} FieldProgram */
  /** @type {FieldProgram|null} */ let bgProg = null;
  /** @type {FieldProgram|null} */ let ptProg = null;
  /** @type {WebGLVertexArrayObject|null} */ let emptyVao = null;

  function initGL(/** @type {WebGL2RenderingContext} */ g) {
    /** @param {number} type @param {string} src */
    const compile = (type, src) => {
      const sh = g.createShader(type);
      if (!sh) throw Error('Shader creation failed');
      g.shaderSource(sh, '#version 300 es\nprecision highp float;\n' + src);
      g.compileShader(sh);
      if (!g.getShaderParameter(sh, g.COMPILE_STATUS))
        throw Error(g.getShaderInfoLog(sh) || 'Shader error');
      return sh;
    };
    /** @param {string} vs @param {string} fs */
    const program = (vs, fs) => {
      const p = g.createProgram();
      if (!p) throw Error('Program creation failed');
      g.attachShader(p, compile(g.VERTEX_SHADER, vs));
      g.attachShader(p, compile(g.FRAGMENT_SHADER, fs));
      g.linkProgram(p);
      if (!g.getProgramParameter(p, g.LINK_STATUS))
        throw Error(g.getProgramInfoLog(p) || 'Link error');
      /** @type {Record<string, WebGLUniformLocation|null>} */
      const u = {};
      for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) {
        const info = g.getActiveUniform(p, i);
        if (info) u[info.name] = g.getUniformLocation(p, info.name);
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
       uniform float uTime, uAspect, uDaylight, uDawn, uDusk, uSleep, uHydration, uNourish, uScroll, uPulse;
       uniform vec2 uPointer, uSun;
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
         for(int i=0;i<5;i++){ v += a * noise(p); p = m * p * 2.02 + 1.13; a *= 0.5; }
         return v;
       }
       void main(){
         vec2 uv = vUv * 2.0 - 1.0;
         vec2 s = vec2(uv.x * uAspect, uv.y) - uPointer * 0.05;
         float t = uTime * 0.024;

         // Automatic palette driven by BOTH local sky clock AND real recorded signals
         vec3 nightAbyss = vec3(0.008, 0.018, 0.052);
         vec3 nightCore  = vec3(0.028, 0.082, 0.215);
         vec3 dawnAbyss  = vec3(0.032, 0.024, 0.072);
         vec3 dawnCore   = vec3(0.245, 0.135, 0.235);
         vec3 dayAbyss   = vec3(0.018, 0.055, 0.135);
         vec3 dayCore    = vec3(0.072, 0.210, 0.395);
         vec3 duskAbyss  = vec3(0.028, 0.020, 0.068);
         vec3 duskCore   = vec3(0.215, 0.095, 0.215);

         vec3 abyss = mix(nightAbyss, dayAbyss, smoothstep(0.15, 0.85, uDaylight));
         abyss = mix(abyss, dawnAbyss, uDawn * 0.85);
         abyss = mix(abyss, duskAbyss, uDusk * 0.85);

         vec3 coreCol = mix(nightCore, dayCore, smoothstep(0.15, 0.85, uDaylight));
         coreCol = mix(coreCol, dawnCore, uDawn * 0.88);
         coreCol = mix(coreCol, duskCore, uDusk * 0.88);

         // Accent glow shifts with both sky phase and real daily rhythm intensity
         vec3 cyanGlow = mix(vec3(0.12, 0.56, 0.92), vec3(0.26, 0.72, 0.98), uDaylight * 0.65);
         vec3 goldDust = mix(vec3(0.96, 0.76, 0.40), vec3(1.0, 0.68, 0.52), max(uDawn, uDusk) * 0.72);

         vec2 center = s - vec2(0.0, -0.22 + uScroll * 0.22);
         float coreR = length(center);
         float upperR = length(s - vec2(0.0, 0.25));

         vec3 col = mix(coreCol, abyss, smoothstep(0.0, 1.5, coreR));

         // Domain-warped cosmic stardust nebula currents
         float w1 = fbm(s * 1.35 + vec2(t * 0.75, -t * 0.42));
         float w2 = fbm(s * 1.85 - vec2(t * 0.55, t * 0.35) + w1 * 1.15);
         float wisps = pow(smoothstep(0.32, 0.88, w2), 1.65);
         float goldRibbon = pow(smoothstep(0.46, 0.92, w1 * 0.6 + w2 * 0.5), 2.1);

         col += cyanGlow * wisps * (0.20 + 0.14 * uHydration) * (1.0 - smoothstep(0.2, 1.8, upperR) * 0.45);
         col += goldDust * goldRibbon * (0.16 + 0.14 * uNourish) * exp(-coreR * coreR * 0.62);

         // Warm breathing bioluminescent heart behind the Living Lotus
         float heart = exp(-coreR * coreR * 2.1);
         float haloBloom = exp(-coreR * coreR * 0.72);
         col += mix(cyanGlow, goldDust, 0.48) * heart * (0.32 + uSleep * 0.16);
         col += coreCol * haloBloom * 0.65;

         // Ripple shockwave on capture / lotus interaction
         float pulseWave = exp(-pow((coreR - (1.0 - uPulse) * 1.8) * 5.2, 2.0)) * uPulse * 0.30;
         col += mix(cyanGlow, goldDust, 0.55) * pulseWave;

         // Gentle screen-space anti-banding grain
         float grain = (hash(gl_FragCoord.xy + fract(uTime) * 19.0) - 0.5) * 0.014;
         outCol = vec4(max(col + grain, 0.0), 1.0);
       }`
    );
    ptProg = program(
      `uniform float uTime, uPixel, uAspect, uMovement, uHydration, uDaylight, uScroll;
       uniform vec2 uPointer;
       out vec3 vCol;
       out float vAlpha;
       float hash(float n){ return fract(sin(n) * 43758.5453123); }
       const float GOLDEN = 2.3999632297;
       const float TAU = 6.2831853072;
       void main(){
         float id = float(gl_VertexID);
         float tier = mod(id, 3.0);
         float u = fract(id * 0.0015625 + hash(id) * 0.01);
         float breath = 1.0 + 0.045 * sin(uTime * 0.75);
         vec2 origin = vec2(0.0, -0.20 + uScroll * 0.22);
         vec2 local = vec2(0.0);
         vec3 tint = vec3(0.45, 0.82, 1.0);
         float sizeBase = 1.5;
         float alphaBase = 0.35;

         if (tier < 0.5) {
           // Layer 1: Golden-angle phyllotaxis seed spiral inside the Living Lotus heart
           float idx = floor(id / 3.0);
           float r = sqrt(max(idx, 1.0) / 220.0) * 0.42 * breath;
           float ang = idx * GOLDEN + uTime * (0.045 + uMovement * 0.025);
           local = vec2(cos(ang), sin(ang)) * r;
           tint = mix(vec3(1.0, 0.86, 0.52), vec3(0.55, 0.88, 1.0), r * 1.9);
           sizeBase = 1.85 + (1.0 - r * 1.6) * 1.25;
           alphaBase = 0.28 + (1.0 - r * 1.4) * 0.42;
         } else if (tier < 1.5) {
           // Layer 2: 6-petal harmonic rose curve breathing around the sanctuary
           float theta = u * TAU + uTime * 0.032;
           float petal = 0.56 + 0.44 * cos(6.0 * theta - uTime * 0.14);
           float r = (0.34 + 0.38 * petal + uHydration * 0.06) * breath;
           local = vec2(cos(theta), sin(theta)) * r;
           tint = mix(vec3(0.36, 0.78, 1.0), vec3(0.98, 0.82, 0.48), petal);
           sizeBase = 1.45 + petal * 1.6;
           alphaBase = 0.18 + petal * 0.42;
         } else {
           // Layer 3: Serene orbital constellation stream sweeping outward in Fibonacci bands
           float ring = 0.52 + floor(mod(id, 4.0)) * 0.19;
           float theta = hash(id * 2.13) * TAU + uTime * (0.024 / ring) * (mod(id, 2.0) < 1.0 ? 1.0 : -1.0);
           local = vec2(cos(theta) * ring * 1.18, sin(theta) * ring * 0.76) * breath;
           tint = mix(vec3(0.66, 0.86, 1.0), vec3(0.96, 0.82, 0.56), hash(id * 7.7));
           sizeBase = 1.1 + hash(id * 3.7) * 1.4;
           alphaBase = 0.16 + hash(id * 5.1) * 0.28;
         }

         vec2 aspectPos = vec2(local.x / max(0.5, uAspect), local.y);
         vec2 p = origin + aspectPos + uPointer * 0.035;
         // Gentle magnetic swirl when cursor / finger passes near a stardust stream
         vec2 d = p - uPointer;
         float wake = exp(-dot(d, d) * 11.0);
         p += vec2(-d.y, d.x) * wake * 0.05;

         gl_Position = vec4(p.x, p.y, 0.0, 1.0);
         float twinkle = 0.72 + 0.28 * sin(uTime * (0.9 + hash(id * 4.3) * 1.6) + id);
         gl_PointSize = clamp((sizeBase + wake * 1.6) * uPixel, 1.0, 6.4 * uPixel);
         vCol = tint;
         vAlpha = alphaBase * twinkle * (1.0 - uDaylight * 0.22);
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
    emptyVao = g.createVertexArray();
  }
  function prepareGL() {
    if (!gl) return;
    try {
      initGL(gl);
    } catch {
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
    if (
      light.width === Math.ceil(width * dpr) &&
      light.height === Math.ceil(height * dpr) &&
      canvas.width === light.width &&
      canvas.height === light.height
    )
      return;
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
    if (!quiet && lastMs && ms - lastMs < (economy() ? 48 : prefs.quality === 'high' ? 0 : 31)) {
      raf = requestAnimationFrame(render);
      return;
    }
    const dt = Math.min(0.18, lastMs ? (ms - lastMs) / 1000 : 0.016);
    lastMs = ms;
    if (!quiet) {
      elapsed += dt;
      cam.zoom += (targetZoom - cam.zoom) * Math.min(1, dt * 6);
      cam.tiltX += (targetTiltX - cam.tiltX) * Math.min(1, dt * 5);
      cam.tiltY += (targetTiltY - cam.tiltY) * Math.min(1, dt * 5);
      // Guiding living wisp gently orbits what's next, or swoops straight to any hovered element
      if (guideHoverEl && guideHoverEl.isConnected) {
        const box = guideHoverEl.getBoundingClientRect();
        if (box.width > 0) {
          guideTargetX = box.left + box.width * 0.5;
          guideTargetY = box.top + box.height * 0.5;
        }
      } else {
        const fallback = root.querySelector('.sanctuary-explore-btn') || orbs[0];
        const fbox = fallback?.getBoundingClientRect();
        const cx = fbox && fbox.width > 0 ? fbox.left + fbox.width * 0.5 : width * 0.5;
        const cy = fbox && fbox.height > 0 ? fbox.top + fbox.height * 0.5 : height * 0.5;
        guideTargetX = cx + Math.cos(elapsed * 0.72) * 58;
        guideTargetY = cy + Math.sin(elapsed * 1.15) * 20;
      }
      const ease = Math.min(1, dt * (guideFocused ? 8.5 : 3.2));
      guideX += (guideTargetX - guideX) * ease;
      guideY += (guideTargetY - guideY) * ease;
      guideTrail.push({ x: guideX, y: guideY });
      while (guideTrail.length > (guideFocused ? 22 : 16)) guideTrail.shift();
    } else {
      cam.zoom = 1;
      cam.tiltX = cam.tiltY = cam.pointerX = cam.pointerY = pulse = 0;
      guideTrail.length = 0;
    }
    if (pulse > 0) pulse = Math.max(0, pulse - dt * 0.78);
    scrollDepth = Math.min(1, Math.max(0, scrollY / Math.max(height, 1)));
    while (ripples.length > 10) ripples.shift();
    while (flights.length > 4) flights.shift();

    const hasWebGL = Boolean(gl && bgProg && ptProg);
    if (gl && bgProg && ptProg) {
      const phase = sky.phase || 'night';
      const sunUvX = sky.sun && !sky.illustrative ? Math.max(0.1, Math.min(0.9, sky.sun.x)) : 0.18;
      const sunUvY = phase === 'night' ? 0.2 : 0.26 + clamp01(sky.daylight) * 0.34;
      gl.disable(gl.BLEND);
      gl.useProgram(bgProg.p);
      gl.bindVertexArray(emptyVao);
      gl.uniform1f(bgProg.u.uTime, prefs.organic === 'false' ? 0 : elapsed);
      gl.uniform1f(bgProg.u.uAspect, width / Math.max(1, height));
      gl.uniform1f(
        bgProg.u.uDaylight,
        phase === 'day' ? Math.max(0.78, clamp01(sky.daylight)) : clamp01(sky.daylight)
      );
      gl.uniform1f(bgProg.u.uDawn, phase === 'dawn' ? 1 : 0);
      gl.uniform1f(bgProg.u.uDusk, phase === 'dusk' ? 1 : 0);
      gl.uniform1f(bgProg.u.uSleep, clamp01(signals.sleep.intensity));
      gl.uniform1f(bgProg.u.uHydration, clamp01(signals.hydration.intensity));
      gl.uniform1f(bgProg.u.uNourish, clamp01(signals.nourishment.intensity));
      gl.uniform1f(bgProg.u.uScroll, scrollDepth);
      gl.uniform1f(bgProg.u.uPulse, quiet ? 0 : pulse);
      gl.uniform2f(bgProg.u.uPointer, cam.pointerX, cam.pointerY);
      gl.uniform2f(bgProg.u.uSun, sunUvX, sunUvY);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(ptProg.p);
      gl.uniform1f(ptProg.u.uTime, elapsed);
      gl.uniform1f(ptProg.u.uPixel, dpr);
      gl.uniform1f(ptProg.u.uAspect, width / Math.max(1, height));
      gl.uniform1f(ptProg.u.uMovement, clamp01(signals.movement.intensity));
      gl.uniform1f(ptProg.u.uHydration, clamp01(signals.hydration.intensity));
      gl.uniform1f(ptProg.u.uDaylight, prefs.sky === 'cinematic' ? 0.25 : clamp01(sky.daylight));
      gl.uniform1f(ptProg.u.uScroll, scrollDepth);
      gl.uniform2f(ptProg.u.uPointer, cam.pointerX, cam.pointerY);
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

    if (overlay) {
      landscape(
        overlay,
        width,
        height,
        elapsed,
        sky,
        signals,
        orbs,
        dust,
        quiet ? 0 : scrollDepth,
        quiet ? 0 : pulse,
        cam,
        ripples,
        flights,
        healthArc,
        quiet ? [] : guideTrail,
        42,
        guideFocused,
        hasWebGL
      );
    }
    if (!quiet && !document.hidden) raf = requestAnimationFrame(render);
  }

  /** @param {PointerEvent} e */
  function onPointer(e) {
    cam.pointerX = (e.clientX / Math.max(1, innerWidth)) * 2 - 1;
    cam.pointerY = 1 - (e.clientY / Math.max(1, innerHeight)) * 2;
    cam.pointerActive = true;
    // Keep the Living Lotus & camera rock-steady on mouse move (only gentle particle wakes react)
    targetTiltX = 0;
    targetTiltY = 0;
    if (elapsed - lastRippleAt > 0.34) {
      lastRippleAt = elapsed;
      ripples.push({ x: e.clientX, y: e.clientY, born: elapsed });
    }
  }
  function onPointerLeave() {
    cam.pointerActive = false;
  }
  function onVis() {
    lastMs = 0;
    if (!document.hidden && !raf && !disposed) raf = requestAnimationFrame(render);
  }

  // Pinch-to-zoom & wheel depth zoom (pinch out past threshold opens the Galaxy)
  let pinchStart = 0;
  let pinchBase = 1;
  let swipeStartX = /** @type {number|null} */ (null);
  let swipeStartY = 0;
  const dist2 = (/** @type {TouchEvent} */ e) =>
    Math.hypot(
      e.touches[0].clientX - e.touches[1].clientX,
      e.touches[0].clientY - e.touches[1].clientY
    );

  root.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length === 2) {
        pinchStart = dist2(e);
        pinchBase = targetZoom;
        swipeStartX = null;
      } else if (
        e.touches.length === 1 &&
        e.target instanceof Element &&
        !e.target.closest('button,a,details,input,select,.orb-popover,.flow-drawer')
      ) {
        swipeStartX = e.touches[0].clientX;
        swipeStartY = e.touches[0].clientY;
        if (e.touches[0].clientY > height * 0.7) {
          ripples.push({ x: e.touches[0].clientX, y: e.touches[0].clientY, born: elapsed });
        }
      }
    },
    { passive: true, signal: lifetime.signal }
  );
  root.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length === 2 && pinchStart > 0) {
        targetZoom = Math.max(0.65, Math.min(1.48, (pinchBase * dist2(e)) / pinchStart));
        if (targetZoom < 0.7) {
          pinchStart = 0;
          targetZoom = 1;
          document.dispatchEvent(new Event('universeopen'));
        }
      }
    },
    { passive: true, signal: lifetime.signal }
  );
  root.addEventListener(
    'touchend',
    (e) => {
      if (pinchStart > 0 && e.touches.length < 2) pinchStart = 0;
      if (swipeStartX !== null && e.changedTouches.length === 1) {
        const dx = e.changedTouches[0].clientX - swipeStartX;
        const dy = Math.abs(e.changedTouches[0].clientY - swipeStartY);
        swipeStartX = null;
        if (Math.abs(dx) > 78 && dy < 60) {
          root.dispatchEvent(new CustomEvent('sanctuary-swipe', { detail: dx < 0 ? 1 : -1 }));
        }
      }
    },
    { passive: true, signal: lifetime.signal }
  );
  root.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        targetZoom = Math.max(0.75, Math.min(1.45, targetZoom - e.deltaY * 0.0018));
        if (targetZoom < 0.78) {
          targetZoom = 1;
          document.dispatchEvent(new Event('universeopen'));
        }
      }
    },
    { passive: false, signal: lifetime.signal }
  );

  // Opt-in gyroscope parallax handler (called from UI Tilt button for iOS permission safety)
  function enableTilt() {
    const onOrient = (/** @type {DeviceOrientationEvent} */ e) => {
      if (typeof e.gamma === 'number') targetTiltX = Math.max(-1, Math.min(1, e.gamma / 28));
      if (typeof e.beta === 'number') targetTiltY = Math.max(-1, Math.min(1, (e.beta - 38) / 28));
    };
    root.addEventListener(
      'disable-tilt',
      () => {
        window.removeEventListener('deviceorientation', onOrient);
        targetTiltX = targetTiltY = 0;
      },
      { once: true, signal: lifetime.signal }
    );
    window.addEventListener('deviceorientation', onOrient, {
      passive: true,
      signal: lifetime.signal
    });
  }
  root.addEventListener('enable-tilt', enableTilt, { signal: lifetime.signal });

  // Connect guiding living particle directly to hovered/focused sanctuary elements
  root.addEventListener(
    'guide-focus',
    (e) => {
      const target = /** @type {CustomEvent<HTMLElement|null>} */ (e).detail;
      guideHoverEl = target;
      guideFocused = Boolean(target);
      if (!raf && !disposed && !document.hidden) raf = requestAnimationFrame(render);
    },
    { signal: lifetime.signal }
  );

  // Confirmed backend write launches a real evidence comet into the central Present water nexus
  function fireEvidenceFlight() {
    const observedIdx = signals.domains.findIndex((d) => d.observed > 0);
    const orb = observedIdx >= 0 ? orbs[observedIdx] : null;
    const dom = observedIdx >= 0 ? signals.domains[observedIdx] : null;
    const box = orb?.getBoundingClientRect();
    const sx = box ? box.left + box.width * 0.5 : width * 0.5;
    const sy = box ? box.top + box.height * 0.5 : height * 0.35;
    flights.push({
      sx,
      sy,
      tx: width * 0.5,
      ty: height * 0.83,
      hue: dom ? dom.hue : 42,
      born: elapsed
    });
    ripples.push({ x: width * 0.5, y: height * 0.83, born: elapsed + 0.9 });
  }

  document.addEventListener(
    'skytime',
    (event) => {
      const next = /** @type {CustomEvent<SkyState>} */ (event).detail;
      sky = next;
      const label = skyLabel(next);
      if (replay.textContent !== label) {
        replay.textContent = label;
        replay.setAttribute('aria-label', label + ' · Open the solar system');
      }
      onVis();
    },
    { signal: lifetime.signal }
  );
  for (const orb of orbs) {
    for (const type of ['pointerenter', 'pointerleave', 'focus', 'blur'])
      orb.addEventListener(type, onVis);
  }
  const bloomObserver = new MutationObserver(() => {
    if (!canvas.isConnected) return dispose();
    onVis();
    const next = document.documentElement.dataset.bloom || '';
    if (next && next !== lastBloom) {
      lastBloom = next;
      pulse = 1;
      fireEvidenceFlight();
      if (!raf && !disposed && !document.hidden) raf = requestAnimationFrame(render);
    }
  });
  bloomObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-bloom', 'data-motion', 'data-route', 'data-sky']
  });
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
    document.removeEventListener('pointerleave', onPointerLeave);
    document.removeEventListener('visibilitychange', onVis);
    document.removeEventListener('universechange', onVis);
    media.removeEventListener('change', onVis);
    if (gl) {
      if (bgProg) gl.deleteProgram(bgProg.p);
      if (ptProg) gl.deleteProgram(ptProg.p);
      if (emptyVao) gl.deleteVertexArray(emptyVao);
    }
  }

  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', onPointer, { passive: true });
  document.addEventListener('pointerleave', onPointerLeave, { passive: true });
  document.addEventListener('visibilitychange', onVis);
  document.addEventListener('universechange', onVis);
  media.addEventListener('change', onVis);
  resize();
}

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
 * @param {SkyState} sky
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
  const root = el('section', '', 'continuum sanctuary');
  root.setAttribute('aria-label', 'Living Continuum Sanctuary');
  const canvas = el('canvas', '', 'continuum-canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const light = el('canvas', '', 'continuum-light');
  light.setAttribute('aria-hidden', 'true');
  root.append(canvas, light);

  const lifetime = new AbortController();
  const canWrite = snapshot.writesEnabled && snapshot.day <= snapshot.today;
  const openTasks = snapshot.tasks.filter((t) => t.status === 'OPEN');

  const stage = el('div', '', 'continuum-stage sanctuary-stage');

  // Quiet top identity whisper (opens Solar Atlas)
  const meta = el('div', '', 'continuum-meta');
  const openGalaxy = () => {
    const open = () => document.dispatchEvent(new Event('universeopen'));
    if (
      document.documentElement.dataset.warp === 'true' &&
      document.documentElement.dataset.motion === 'true' &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      getWarpPortal().trigger({
        direction: -1,
        duration: 520,
        onPeak: () => {
          if (root.isConnected) open();
        }
      });
    else open();
  };
  const replay = button(skyLabel(sky), openGalaxy, 'continuum-sky sky-replay');
  replay.title = 'Open Solar Atlas & Galaxy';
  replay.setAttribute('aria-label', skyLabel(sky) + ' · Open the solar system');
  meta.append(
    el(
      'span',
      formatDay(snapshot.day, { weekday: 'long', month: 'long', day: 'numeric' }),
      'continuum-date'
    ),
    replay
  );

  // Ultra-minimal numeric whisper — let the glowing lotus tell the story.
  const defaultStory = [
    signals.coverage.observed + ' / ' + signals.coverage.total + ' lit',
    openTasks.length ? openTasks.length + ' open' : ''
  ]
    .filter(Boolean)
    .join('  ·  ');
  const storyWhisper = el('p', defaultStory, 'sanctuary-whisper');
  storyWhisper.setAttribute('aria-live', 'polite');

  /** @param {HTMLElement} node @param {string} story */
  function bindGuide(node, story) {
    const enter = () => {
      if (expanded && node !== exploreToggle) storyWhisper.textContent = story;
      root.dispatchEvent(new CustomEvent('guide-focus', { detail: node }));
    };
    const leave = () => {
      storyWhisper.textContent = defaultStory;
      root.dispatchEvent(new CustomEvent('guide-focus', { detail: null }));
    };
    node.addEventListener('pointerenter', enter);
    node.addEventListener('focus', enter);
    node.addEventListener('pointerleave', leave);
    node.addEventListener('blur', leave);
  }
  bindGuide(replay, 'Open the Solar Atlas to switch apps.');

  // Subtle breathing headline + minimal Explore trigger (starts collapsed & serene!)
  const hero = el('div', '', 'continuum-hero sanctuary-hero');
  const collapsible = el('div', '', 'sanctuary-collapsible');
  collapsible.hidden = true;
  let expanded = false;
  root.dataset.expanded = 'false';
  const exploreToggle = button(
    'Explore today',
    () => setExpanded(!expanded),
    'sanctuary-explore-btn'
  );
  exploreToggle.setAttribute('aria-expanded', 'false');
  bindGuide(exploreToggle, 'Choose an activity or add a moment.');
  function setExpanded(/** @type {boolean} */ open) {
    expanded = open;
    storyWhisper.textContent = defaultStory;
    root.dataset.expanded = String(open);
    collapsible.hidden = !open;
    exploreToggle.setAttribute('aria-expanded', String(open));
    exploreToggle.textContent = open ? 'Quiet view' : 'Explore today';
    if (!open) closePopover();
  }
  const greeting = el('span', '', 'welcome-script');
  const name =
    snapshot.mode === 'demo'
      ? 'Mira'
      : decodeURIComponent(document.getElementById('living-universe')?.dataset.greeting || '');
  greeting.classList.toggle('long-name', Array.from(name).length > 9);
  function welcome(/** @type {SkyState} */ state) {
    const hour = Number(state.label.split(':')[0]);
    const line =
      state.phase === 'dawn'
        ? 'Good morning'
        : state.phase === 'day'
          ? hour < 12
            ? 'Good morning'
            : 'Good afternoon'
          : state.phase === 'dusk'
            ? 'Good evening'
            : 'Welcome back';
    const personal = name ? line + ', ' + name : line;
    if (greeting.textContent !== personal) greeting.textContent = personal;
  }
  welcome(sky);
  document.addEventListener(
    'skytime',
    (e) => welcome(/** @type {CustomEvent<SkyState>} */ (e).detail),
    { signal: lifetime.signal }
  );
  try {
    if (!sessionStorage.getItem('yt-welcomed')) {
      greeting.classList.add('is-arriving');
      sessionStorage.setItem('yt-welcomed', '1');
    }
  } catch {}
  const headline = el('h1', snapshot.intention || 'Make room for life.');
  let pulseCard = /** @type {HTMLElement|null} */ (null);
  if (snapshot.guide && (snapshot.guide.action || snapshot.guide.goal)) {
    const g = snapshot.guide;
    const pill = el('aside', '', 'sanctuary-pulse is-minimal');
    pill.setAttribute('aria-label', g.ai ? 'YUTORI AI' : 'Daily read');
    const dots = el('span', '', 'pulse-dots');
    dots.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < Math.min(6, signals.coverage.total); i++) {
      dots.append(el('i', '', i < signals.coverage.observed ? 'is-lit' : ''));
    }
    const label = el(
      'span',
      (g.ai ? '✦ YUTORI AI · ' : '') + (g.goal || 'Next step'),
      'pulse-label'
    );
    pill.append(dots, label);
    if (g.activity && snapshot.writesEnabled) {
      const actBtn = button('Go', () => capture(g.activity), 'sanctuary-pulse-cta');
      actBtn.title = g.action;
      bindGuide(actBtn, g.action);
      pill.append(actBtn);
    }
    const hideBtn = button(
      '×',
      () => {
        pill.hidden = true;
      },
      'sanctuary-pulse-close'
    );
    hideBtn.setAttribute('aria-label', 'Hide');
    pill.append(hideBtn);
    pulseCard = pill;

    // Motion+-inspired natural-cadence typewriter: preserves aria-label for accessibility,
    // backspaces the initial motto smoothly, then types YUTORI AI's read with human timing variance.
    const quiet =
      document.documentElement.dataset.motion === 'false' ||
      matchMedia('(prefers-reduced-motion: reduce)').matches;
    const initialMotto = headline.textContent || 'Make room for life.';
    const aiLine = g.action.replace(/Stretch:\s*/i, '');
    if (aiLine && !quiet) {
      let activeTimer = 0;
      const cancel = () => window.clearTimeout(activeTimer);
      lifetime.signal.addEventListener('abort', cancel, { once: true });

      /** @param {string} ch */
      const charDelay = (ch) => {
        if (/[.!?]/.test(ch)) return 310;
        if (/[,;—–·:]/.test(ch)) return 165;
        if (ch === ' ') return 48 + Math.random() * 26;
        return 17 + Math.random() * 22;
      };

      const startRewrite = () => {
        if (!headline.isConnected || lifetime.signal.aborted) return;
        headline.setAttribute('aria-label', aiLine);
        headline.classList.add('is-typing');
        let backLen = initialMotto.length;
        const stepBackspace = () => {
          if (!headline.isConnected || lifetime.signal.aborted) return;
          backLen = Math.max(0, backLen - (backLen > 8 ? 2 : 1));
          headline.textContent = initialMotto.slice(0, backLen);
          if (backLen > 0) {
            activeTimer = window.setTimeout(stepBackspace, 18 + Math.random() * 14);
            return;
          }
          headline.classList.add('is-ai-typed');
          let idx = 0;
          const stepType = () => {
            if (!headline.isConnected || lifetime.signal.aborted) return;
            idx += 1;
            const ch = aiLine[idx - 1] || '';
            headline.textContent = aiLine.slice(0, idx);
            if (idx < aiLine.length) {
              activeTimer = window.setTimeout(stepType, charDelay(ch));
            } else {
              activeTimer = window.setTimeout(() => {
                if (headline.isConnected) headline.classList.remove('is-typing');
              }, 1100);
            }
          };
          activeTimer = window.setTimeout(stepType, 240);
        };
        stepBackspace();
      };

      activeTimer = window.setTimeout(startRewrite, 2100);
    } else if (aiLine) {
      headline.textContent = aiLine;
      headline.setAttribute('aria-label', aiLine);
      headline.classList.add('is-ai-typed');
    }
  }

  // Luminous SVG path-offset Infinity Breath Loop (Motion-style pathLength=1, zero dependencies)
  const ratio = Math.max(0.14, signals.coverage.observed / Math.max(1, signals.coverage.total));
  const segLen = Number((0.12 + ratio * 0.24).toFixed(3));
  const gapLen = Number((1 - segLen).toFixed(3));
  const ns = 'http://www.w3.org/2000/svg';
  const infinitySvg = document.createElementNS(ns, 'svg');
  infinitySvg.setAttribute('viewBox', '0 0 480 240');
  infinitySvg.setAttribute('class', 'sanctuary-breath-loop');
  infinitySvg.setAttribute('aria-hidden', 'true');
  const loopD =
    'M48,120 C48,24 168,24 240,120 C312,216 432,216 432,120 C432,24 312,24 240,120 C168,216 48,216 48,120 Z';
  const trackPath = document.createElementNS(ns, 'path');
  trackPath.setAttribute('d', loopD);
  trackPath.setAttribute('class', 'breath-track');
  const goldBeam = document.createElementNS(ns, 'path');
  goldBeam.setAttribute('d', loopD);
  goldBeam.setAttribute('pathLength', '1');
  goldBeam.setAttribute('class', 'breath-beam is-gold');
  goldBeam.style.strokeDasharray = segLen + ' ' + gapLen;
  const cyanBeam = document.createElementNS(ns, 'path');
  cyanBeam.setAttribute('d', loopD);
  cyanBeam.setAttribute('pathLength', '1');
  cyanBeam.setAttribute('class', 'breath-beam is-cyan');
  cyanBeam.style.strokeDasharray =
    (segLen * 0.72).toFixed(3) + ' ' + (1 - segLen * 0.72).toFixed(3);
  infinitySvg.append(trackPath, cyanBeam, goldBeam);

  hero.append(
    meta,
    greeting,
    infinitySvg,
    headline,
    storyWhisper,
    ...(pulseCard ? [pulseCard] : []),
    exploreToggle
  );

  const lakeKey = el('span', '', 'lake-key');
  lakeKey.hidden = true;
  root.append(lakeKey);

  // Floating glass Domain Orbs (100% driven by Activity_Config life_dimension!)
  const orbField = el('div', '', 'sanctuary-orbs');
  orbField.setAttribute('role', 'list');
  orbField.setAttribute('aria-label', 'Configured life domains');

  // Shared floating popover that expands seamlessly when any Domain Orb is tapped
  const popover = el('div', '', 'orb-popover');
  popover.hidden = true;
  popover.setAttribute('role', 'dialog');
  popover.setAttribute('aria-label', 'Domain details');
  let activeOrbIdx = -1;

  /** @type {HTMLButtonElement[]} */
  const orbs = [];

  function closePopover() {
    popover.hidden = true;
    orbs.forEach((o) => {
      o.classList.remove('is-open');
      o.setAttribute('aria-expanded', 'false');
    });
    activeOrbIdx = -1;
  }

  signals.domains.forEach((dom, idx) => {
    const orb = button(
      '',
      () => openDomainPopover(idx),
      'sanctuary-orb' + (dom.observed === 0 ? ' is-unknown' : '')
    );
    orb.setAttribute('role', 'listitem');
    orb.setAttribute('aria-expanded', 'false');
    orb.style.setProperty('--dom-hue', String(dom.hue));
    orb.style.setProperty('--float-delay', String(-(idx * 1.15)) + 's');
    const ratio = dom.total > 0 ? dom.observed / dom.total : 0;
    orb.style.setProperty('--orb-fill', String(Math.round(ratio * 100)) + '%');

    // Subtle luminous SVG halo ring showing coverage honestly (open dashed when unknown)
    const ns = 'http://www.w3.org/2000/svg';
    const ring = document.createElementNS(ns, 'svg');
    ring.setAttribute('viewBox', '0 0 64 64');
    ring.setAttribute('aria-hidden', 'true');
    ring.classList.add('orb-ring');
    const track = document.createElementNS(ns, 'circle');
    track.setAttribute('cx', '32');
    track.setAttribute('cy', '32');
    track.setAttribute('r', '28');
    track.classList.add('orb-ring-track');
    const arc = document.createElementNS(ns, 'circle');
    arc.setAttribute('cx', '32');
    arc.setAttribute('cy', '32');
    arc.setAttribute('r', '28');
    const circ = 2 * Math.PI * 28;
    arc.setAttribute('stroke-dasharray', String(circ));
    arc.setAttribute('stroke-dashoffset', String(circ * (1 - ratio)));
    arc.classList.add('orb-ring-arc');
    ring.append(track, arc);

    const core = el('span', '', 'orb-core');
    core.append(
      el('span', dom.label, 'orb-name'),
      el('small', dom.observed + '/' + dom.total, 'orb-count')
    );
    orb.append(ring, core);
    bindGuide(
      orb,
      dom.observed === 0
        ? dom.label + ' — quiet so far today. Tap to log an activity.'
        : dom.label +
            ' — ' +
            dom.observed +
            ' of ' +
            dom.total +
            ' recorded today. Tap to inspect or update.'
    );
    orbs.push(orb);
    orbField.append(orb);
  });

  function openDomainPopover(/** @type {number} */ idx) {
    if (activeOrbIdx === idx && !popover.hidden) {
      closePopover();
      return;
    }
    const dom = signals.domains[idx];
    if (!dom) return;
    activeOrbIdx = idx;
    orbs.forEach((o, j) => {
      o.classList.toggle('is-open', j === idx);
      o.setAttribute('aria-expanded', String(j === idx));
    });
    const acts = snapshot.activities.filter(
      (a) => (a.dimension.trim() || 'Observations').toLowerCase() === dom.label.toLowerCase()
    );
    popover.replaceChildren();
    popover.style.setProperty('--dom-hue', String(dom.hue));
    const head = el('div', '', 'orb-pop-head');
    head.append(el('strong', dom.label), button('×', closePopover, 'orb-pop-close'));
    const body = el('div', '', 'orb-pop-list');
    for (const a of acts) {
      const row = el('div', '', 'orb-pop-row');
      const info = el('div', '', 'orb-pop-info');
      info.append(
        el('span', a.name),
        el('small', a.count > 0 ? formatValue(a.value, a.unit) : 'Not recorded')
      );
      const logBtn = button(
        a.count > 0 ? 'Update' : '+ Log',
        () => {
          closePopover();
          capture(a.id);
        },
        'orb-pop-log'
      );
      logBtn.disabled = !canWrite;
      row.append(info, logBtn);
      body.append(row);
    }
    const foot = el('div', '', 'orb-pop-foot');
    foot.append(
      button(
        'Explore patterns →',
        () => {
          closePopover();
          patterns();
        },
        'orb-pop-link'
      ),
      button(
        'Daily records',
        () => {
          closePopover();
          root.dispatchEvent(
            new CustomEvent('inspect-domain', { bubbles: true, detail: dom.label })
          );
        },
        'orb-pop-link'
      )
    );
    popover.append(head, body, foot);
    popover.hidden = false;
  }

  // Collapsible right-edge "Flow" drawer (hidden until clicked — zero clutter on arrival!)
  const flowDrawer = el('aside', '', 'flow-drawer');
  flowDrawer.hidden = true;
  flowDrawer.setAttribute('aria-label', "Today's Flow and quiet signals");
  const flowHead = el('div', '', 'flow-head');
  flowHead.append(
    el('strong', "Today's Flow"),
    button(
      '×',
      () => {
        flowDrawer.hidden = true;
      },
      'orb-pop-close'
    )
  );
  const flowBody = el('div', '', 'flow-body');

  // 1) Open commitments preview
  const taskSec = el('div', '', 'flow-sec');
  taskSec.append(el('small', 'COMMITMENTS', 'flow-label'));
  if (openTasks.length) {
    for (const t of openTasks.slice(0, 4)) {
      const row = el('div', '', 'flow-item');
      const detail = el('details');
      detail.append(
        el('summary', t.title),
        el('p', taskContext(t, snapshot.today) || 'No time estimate')
      );
      if (t.notes) detail.append(el('p', t.notes));
      row.append(detail, el('em', t.priority || 'Open'));
      taskSec.append(row);
    }
  } else {
    taskSec.append(el('p', 'No open commitments right now.', 'flow-muted'));
  }
  taskSec.append(
    button(
      'Open Life Desk →',
      () => {
        flowDrawer.hidden = true;
        desk();
      },
      'orb-pop-link'
    )
  );
  flowBody.append(taskSec);

  // 2) Real live Health_Daily_Metrics telemetry whisper (when available)
  if (snapshot.healthArc) {
    const hSec = el('div', '', 'flow-sec');
    hSec.append(el('small', 'LIVE RHYTHM', 'flow-label'));
    const h = snapshot.healthArc;
    if (h.sleepStart && h.sleepEnd) {
      hSec.append(
        el(
          'div',
          'Sleep window · ' + h.sleepStart.slice(11, 16) + ' → ' + h.sleepEnd.slice(11, 16),
          'flow-item'
        )
      );
    }
    if (h.napHours !== null) hSec.append(el('div', 'Nap · ' + h.napHours + ' hrs', 'flow-item'));
    if (h.hourlySteps.length) {
      const total = h.hourlySteps.reduce((s, p) => s + p.steps, 0);
      hSec.append(
        el(
          'div',
          'Hourly steps · ' + total.toLocaleString() + ' across ' + h.hourlySteps.length + ' hrs',
          'flow-item'
        )
      );
    }
    flowBody.append(hSec);
  }

  // 3) Digital Discipline quiet signal (when present)
  if (snapshot.digitalSummary) {
    const dSec = el('div', '', 'flow-sec');
    dSec.append(el('small', 'DIGITAL DISCIPLINE', 'flow-label'));
    const ds = snapshot.digitalSummary;
    dSec.append(
      el(
        'div',
        ds.minutes +
          ' min logged' +
          (ds.worthNoCount ? ' · ' + ds.worthNoCount + ' marked Worth: No' : '') +
          (ds.topApp ? ' · Top: ' + ds.topApp : ''),
        'flow-item'
      )
    );
    flowBody.append(dSec);
  }

  // 4) Transparent Context Lens (when guide exists)
  if (snapshot.guide && (snapshot.guide.action || snapshot.guide.goal)) {
    const gSec = el('div', '', 'flow-sec');
    gSec.append(el('small', snapshot.guide.ai ? 'GEMINI · NEXT STEP' : 'NEXT STEP', 'flow-label'));
    gSec.append(el('p', snapshot.guide.goal || snapshot.guide.action, 'flow-text'));
    if (
      snapshot.guide.goal &&
      snapshot.guide.action &&
      snapshot.guide.action !== snapshot.guide.goal
    )
      gSec.append(el('p', snapshot.guide.action, 'flow-text'));
    if (snapshot.guide.why) gSec.append(el('p', snapshot.guide.why, 'flow-muted'));
    if (snapshot.guide.activity && canWrite) {
      gSec.append(
        button(
          'Log this',
          () => {
            flowDrawer.hidden = true;
            capture(snapshot.guide?.activity || '');
          },
          'orb-pop-log'
        )
      );
    }
    flowBody.append(gSec);
  }

  // 4.5) Story-Driven Journey Roadmap (guides new & returning users proactively)
  const rSec = el('div', '', 'flow-sec journey-roadmap');
  rSec.append(el('small', 'YOUR JOURNEY · ROADMAP', 'flow-label'));
  const stepsList = el('div', '', 'roadmap-steps');
  const loggedAny = signals.coverage.observed > 0;
  const hasReflection = snapshot.activities.some((a) => a.type === 'TEXT' && a.count > 0);
  const journeySteps = [
    {
      num: '01',
      title: 'Capture truth',
      impact:
        signals.coverage.observed +
        ' of ' +
        signals.coverage.total +
        ' logged today — builds your honest baseline.',
      status: loggedAny ? 'done' : 'now',
      action: () => {
        flowDrawer.hidden = true;
        capture('');
      }
    },
    {
      num: '02',
      title: 'See patterns',
      impact: 'Compare 7, 30 & 90 days to spot what fuels your energy.',
      status: loggedAny ? 'now' : 'next',
      action: () => {
        flowDrawer.hidden = true;
        patterns();
      }
    },
    {
      num: '03',
      title: 'Act in Life Desk',
      impact: openTasks.length
        ? openTasks.length +
          ' open commitment' +
          (openTasks.length === 1 ? '' : 's') +
          ' ready to move.'
        : 'All clear — protect space for what matters next.',
      status: openTasks.length ? 'now' : 'done',
      action: () => {
        flowDrawer.hidden = true;
        desk();
      }
    },
    {
      num: '04',
      title: 'Reflect & level up',
      impact: hasReflection
        ? 'Today’s reflection is saved — turn insights into momentum.'
        : 'Let the AI Coach & Journal surface blind spots and challenges.',
      status: hasReflection ? 'done' : 'next',
      action: () => {
        flowDrawer.hidden = true;
        journal();
      }
    }
  ];
  for (const st of journeySteps) {
    const row = button('', st.action, 'roadmap-step is-' + st.status);
    row.append(
      el('span', st.num, 'roadmap-num'),
      el('span', st.title, 'roadmap-title'),
      el('small', st.impact, 'roadmap-impact')
    );
    stepsList.append(row);
  }
  rSec.append(stepsList);
  flowBody.append(rSec);

  // 5) Connected 3-layer ecosystem pulse (redacted owner-only)
  const { host, family, finora } = readEcosystemData();
  const eSec = el('div', '', 'flow-sec');
  eSec.append(el('small', 'CONNECTED WORLDS', 'flow-label'));
  const destRow = el('div', '', 'flow-links');
  /** @param {string} key @param {string} label @param {string} intent */
  const worldBtn = (key, label, intent) => {
    const b = button(
      label,
      () => {
        const url = host?.worldDestination?.(key, intent);
        if (!url) openGalaxy();
        else window.open(url, '_blank', 'noopener,noreferrer');
      },
      'orb-pop-link'
    );
    destRow.append(b);
  };
  worldBtn('family', family || 'GrowingTogether', family === 'Care soon' ? 'care' : 'threads');
  worldBtn('finora', finora ? 'FINORA · ' + finora : 'FINORA', 'review');
  eSec.append(destRow);
  flowBody.append(eSec);
  flowDrawer.append(flowHead, flowBody);

  // Collapsible right-corner Flow handle + optional gyroscope Tilt toggle
  const edgeHandles = el('div', '', 'sanctuary-handles');
  const flowToggle = button(
    '✦ Flow' + (openTasks.length ? ' · ' + openTasks.length : ''),
    () => {
      flowDrawer.hidden = !flowDrawer.hidden;
    },
    'sanctuary-chip'
  );
  flowToggle.title = 'Open commitments, live rhythm & connected worlds';
  edgeHandles.append(flowToggle);

  if (
    typeof DeviceOrientationEvent !== 'undefined' &&
    navigator.maxTouchPoints > 0 &&
    matchMedia('(pointer:coarse)').matches
  ) {
    const tiltBtn = button(
      'Tilt',
      async () => {
        try {
          if (tiltBtn.classList.contains('is-lit')) {
            root.dispatchEvent(new Event('disable-tilt'));
            tiltBtn.classList.remove('is-lit');
            tiltBtn.textContent = 'Tilt';
            tiltBtn.setAttribute('aria-pressed', 'false');
            return;
          }
          const perm = /** @type {{requestPermission?:()=>Promise<string>}} */ (
            DeviceOrientationEvent
          ).requestPermission;
          if (typeof perm === 'function') {
            const res = await perm.call(DeviceOrientationEvent);
            if (res !== 'granted') throw Error('Permission denied');
          }
          root.dispatchEvent(new Event('enable-tilt'));
          tiltBtn.classList.add('is-lit');
          tiltBtn.textContent = 'Tilt · On';
          tiltBtn.setAttribute('aria-pressed', 'true');
        } catch {
          tiltBtn.textContent = 'Tilt unavailable';
          tiltBtn.disabled = true;
        }
      },
      'sanctuary-chip is-subtle'
    );
    tiltBtn.setAttribute('aria-pressed', 'false');
    tiltBtn.title = 'Enable subtle 3D phone tilt parallax';
    edgeHandles.append(tiltBtn);
  }

  // Horizon Journey Arc (minimal bottom timeline beads leading through the living world)
  const nexusArc = el('div', '', 'sanctuary-arc');
  nexusArc.setAttribute('role', 'navigation');
  nexusArc.setAttribute('aria-label', 'Explore YUTORI worlds');
  /** @param {string} label @param {string} hint @param {()=>void} onClick @param {string} story @param {boolean} [isPresent] */
  const bead = (label, hint, onClick, story, isPresent = false) => {
    const b = button('', onClick, 'arc-bead' + (isPresent ? ' is-present' : ''));
    b.append(el('span', '', 'arc-node'), el('strong', label), el('small', hint));
    bindGuide(b, story);
    nexusArc.append(b);
  };
  bead(
    'Life Desk',
    openTasks.length + ' open',
    () => desk(),
    'Life Desk — ' + openTasks.length + ' open commitment(s). Choose one next step.'
  );
  bead(
    'Patterns',
    'Time flight',
    () => patterns(),
    'Life Patterns — travel forward and back through your real recorded days.'
  );
  bead(
    'Present',
    signals.coverage.observed + '/' + signals.coverage.total + ' lit',
    () => capture(''),
    'Present — record what actually happened right now in 10 seconds.',
    true
  );
  bead(
    'Journal',
    'Reflect',
    () => journal(),
    'Journal — quiet water for honest reflection and looking back.'
  );
  const galaxyOrb = button('', openGalaxy, 'arc-bead');
  galaxyOrb.append(glyph('orbit'), el('strong', 'Galaxy'), el('small', 'Solar Atlas'));
  bindGuide(galaxyOrb, 'Galaxy — zoom out to the Solar Atlas, GrowingTogether & FINORA.');
  nexusArc.append(galaxyOrb);

  // Subtle compact capture strip (1 row, unobtrusive)
  const quick = el('div', '', 'continuum-quick sanctuary-quick');
  quick.setAttribute('role', 'group');
  quick.setAttribute('aria-label', 'Quick capture');
  const addBtn = button('+ Capture', () => capture(''), 'continuum-cta sanctuary-cta');
  addBtn.disabled = !canWrite;
  quick.append(addBtn);
  for (const act of snapshot.activities.slice(0, 4)) {
    const logged = act.count > 0 && act.value !== null && act.value !== '';
    const qBtn = button(
      (logged ? '✦ ' : '') + act.name,
      () => capture(act.id),
      'continuum-quick-pill' + (logged ? ' is-lit' : '')
    );
    qBtn.disabled = !canWrite;
    quick.append(qBtn);
  }

  // Swipe left/right to open adjacent sanctuary rooms
  root.addEventListener(
    'sanctuary-swipe',
    (e) => {
      const dir = /** @type {CustomEvent<number>} */ (e).detail;
      if (dir > 0) patterns();
      else desk();
    },
    { signal: lifetime.signal }
  );

  // Click empty sky to dismiss open popovers cleanly
  root.addEventListener(
    'click',
    (e) => {
      if (!(e.target instanceof Element)) return;
      if (!popover.hidden && !popover.contains(e.target) && !e.target.closest('.sanctuary-orb')) {
        closePopover();
      }
      if (
        !flowDrawer.hidden &&
        !flowDrawer.contains(e.target) &&
        !e.target.closest('.sanctuary-handles') &&
        !e.target.closest('.sanctuary-pulse-ghost')
      ) {
        flowDrawer.hidden = true;
      }
    },
    { signal: lifetime.signal }
  );

  bindGuide(
    flowToggle,
    "Today's Flow — peek at commitments, live Apple Health rhythm & connected worlds."
  );
  collapsible.append(orbField, nexusArc, quick);
  stage.append(hero, collapsible, popover);
  root.append(edgeHandles, flowDrawer, stage);

  mountProceduralField(
    canvas,
    light,
    replay,
    orbs,
    signals,
    sky,
    particles,
    snapshot.healthArc,
    lifetime,
    root
  );
  return root;
}
