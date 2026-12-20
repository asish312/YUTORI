/**
 * Shared pure-procedural WebGL2 + Canvas 2D Living Continuum atmospheric core.
 * Zero external dependencies, zero static reference paintings, zero cartoons.
 *
 * Powers:
 * - YUTORI Today (Cosmic Time sky + Living Time currents + data-driven calm modulation)
 * - GrowingTogether backdrop (soft blue-universe sky + Life Threads foundation)
 * - FINORA subtle atmosphere tint (calm | watch | review — zero currency values in GPU)
 *
 * Invariants:
 * - Ambient nature never freezes on missing records, scroll stop, or missed commitments.
 * - Hidden-tab suspension, DPR capped at <= 1.75, reduced-motion respected, full dispose().
 * - Zero network, storage, or AI calls inside animation frames.
 */

export function createContinuumField(canvas, options = {}) {
  const mode = options.mode || 'yutori'; // 'yutori' | 'family' | 'finora'
  let reduced =
    Boolean(options.reducedMotion) ||
    (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  let daylight = typeof options.daylight === 'number' ? options.daylight : 0.15;
  let signals = { sleep: 0, movement: 0, hydration: 0, nourishment: 0, finoraStatus: 'calm' };
  let pulse = 0;
  let pulseColor = [0.95, 0.8, 0.48];
  let pointerX = 0;
  let pointerY = 0;
  let scrollDepth = 0;
  let disposed = false;
  let raf = 0;
  let lastMs = 0;
  let elapsed = 0;

  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: 'low-power'
  });

  function clamp01(v) {
    return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
  }

  function applyThemePalette() {
    if (mode === 'family') {
      return {
        a: [0.16, 0.34, 0.72],
        b: [0.22, 0.56, 0.68],
        star: [0.9, 0.94, 1.0]
      };
    }
    if (mode === 'finora') {
      if (signals.finoraStatus === 'review') {
        return { a: [0.58, 0.36, 0.14], b: [0.14, 0.28, 0.52], star: [0.98, 0.86, 0.64] };
      }
      if (signals.finoraStatus === 'watch') {
        return { a: [0.46, 0.38, 0.18], b: [0.12, 0.36, 0.48], star: [0.95, 0.88, 0.72] };
      }
      return { a: [0.12, 0.42, 0.46], b: [0.18, 0.26, 0.58], star: [0.88, 0.94, 0.98] };
    }
    // YUTORI default: restrained obsidian, indigo, dawn gold, teal & ivory
    return {
      a: [0.14 + signals.nourishment * 0.22, 0.26 + signals.hydration * 0.14, 0.56],
      b: [0.46 + signals.sleep * 0.16, 0.34 + signals.nourishment * 0.12, 0.22 + signals.sleep * 0.1],
      star: [0.96, 0.91, 0.82]
    };
  }

  // Fallback Canvas 2D renderer when WebGL2 is unavailable
  const ctx2d = gl ? null : canvas.getContext('2d');
  const fallbackStars = Array.from({ length: 120 }, (_, i) => ({
    x: ((i * 73.17) % 100) / 100,
    y: ((i * 41.89) % 100) / 100,
    z: 0.2 + ((i * 19.3) % 80) / 100,
    p: i * 1.13
  }));

  let bgProg = null;
  let ptProg = null;
  let emptyVao = null;
  if (gl) {
    function compile(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, '#version 300 es\nprecision highp float;\n' + src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(sh) || 'Shader compile failed');
      }
      return sh;
    }
    function program(vs, fs) {
      const p = gl.createProgram();
      gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
      gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(p) || 'Shader link failed');
      }
      const u = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
        const name = gl.getActiveUniform(p, i).name;
        u[name] = gl.getUniformLocation(p, name);
      }
      return { p, u };
    }

    bgProg = program(
      `out vec2 vUv;
       void main(){
         vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
         vUv = p;
         gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
       }`,
      `in vec2 vUv;
       uniform float uTime, uAspect, uDaylight, uSleep, uHydration, uPulse, uScroll;
       uniform vec2 uPointer;
       uniform vec3 uColA, uColB, uPulseCol;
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
         vec2 s = vec2(uv.x * uAspect, uv.y) - uPointer * 0.08;
         float t = uTime * 0.035;
         float haze = fbm(s * 1.15 + vec2(t, -t * 0.4 + uScroll * 0.35));
         float veil = fbm(s * 2.10 - vec2(t * 0.6, t * 0.5) + haze * 1.1);

         // Cosmic Time vertical sky gradient (deep obsidian night -> quiet dawn/daylight horizon)
         float h = clamp(vUv.y, 0.0, 1.0);
         vec3 nightZenith = vec3(0.012, 0.020, 0.052);
         vec3 nightHorizon = mix(vec3(0.032, 0.052, 0.115), uColA * 0.42, 0.55);
         vec3 dayZenith = vec3(0.048, 0.105, 0.210);
         vec3 dayHorizon = mix(vec3(0.18, 0.28, 0.42), uColB * 0.68, 0.5);
         vec3 sky = mix(mix(nightHorizon, nightZenith, pow(h, 0.72)),
                        mix(dayHorizon, dayZenith, pow(h, 0.78)), uDaylight * 0.78);

         // Restrained sleep-clarity atmospheric stillness & hydration shimmer near horizon
         float clarity = 0.72 + uSleep * 0.36;
         vec3 nebula = uColA * pow(smoothstep(0.32, 0.92, veil), 1.7) * 0.22 * clarity
                     + uColB * pow(smoothstep(0.38, 0.94, haze), 1.9) * 0.16 * clarity;
         float shimmer = exp(-pow((h - 0.18) * 5.2, 2.0)) * (0.04 + uHydration * 0.09)
                       * (0.7 + 0.3 * sin(s.x * 5.0 - uTime * 0.6 + haze * 4.0));
         // Confirmed evidence convergence ring
         float r = length(s);
         float wave = exp(-pow((r - (1.0 - uPulse) * 1.8) * 4.5, 2.0)) * uPulse * 0.36;
         vec3 col = sky + nebula * (1.0 - h * 0.35) + mix(uColA, vec3(0.75, 0.95, 1.0), 0.5) * shimmer + uPulseCol * wave;
         float grain = (hash(gl_FragCoord.xy + fract(uTime) * 19.0) - 0.5) * 0.012;
         outCol = vec4(max(col + grain, 0.0), 1.0);
       }`
    );

    ptProg = program(
      `uniform float uTime, uAspect, uPixel, uMovement, uHydration, uDaylight, uScroll;
       uniform vec2 uPointer;
       uniform vec3 uStarCol, uColA;
       out vec3 vCol;
       out float vAlpha;
       float hash(float n){ return fract(sin(n) * 43758.5453123); }
       void main(){
         float id = float(gl_VertexID);
         float hx = hash(id * 1.37 + 3.0);
         float hy = hash(id * 2.91 + 7.0);
         float hz = 0.2 + hash(id * 4.13 + 11.0) * 0.8;
         // Continuous Living Time drift; movement gently increases rhythmic current pace.
         float pace = 0.012 + uMovement * 0.016;
         float x = fract(hx + uTime * pace * (0.35 + hz)) * 2.3 - 1.15;
         float y = fract(hy + sin(uTime * 0.22 + id * 0.1) * 0.012 + uScroll * 0.18 * hz) * 2.2 - 1.1;
         vec2 p = vec2(x, y) + uPointer * (1.0 - hz) * 0.09;
         vec2 d = p - uPointer;
         float wake = exp(-dot(d, d) * 10.0);
         p += normalize(d + vec2(0.0001)) * wake * 0.03;
         gl_Position = vec4(p.x, p.y, 0.0, 1.0);
         float size = (0.7 + hz * 1.9 + wake * 1.2 + uHydration * 0.35) * uPixel;
         gl_PointSize = clamp(size, 1.0, 6.5 * uPixel);
         float twinkle = 0.65 + 0.35 * sin(uTime * (0.8 + hx * 2.2) + id);
         vCol = mix(uStarCol, uColA + 0.35, hash(id * 7.7));
         vAlpha = (0.14 + hz * 0.56) * twinkle * (1.0 - uDaylight * 0.42);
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
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      cancelAnimationFrame(raf);
      raf = 0;
    });
  }

  let width = 1;
  let height = 1;
  let dpr = 1;
  function resize() {
    width = Math.max(1, canvas.clientWidth || innerWidth);
    height = Math.max(1, canvas.clientHeight || innerHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    canvas.width = Math.ceil(width * dpr);
    canvas.height = Math.ceil(height * dpr);
    if (gl) gl.viewport(0, 0, canvas.width, canvas.height);
    if (ctx2d) ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    render(performance.now());
  }

  function render(ms) {
    raf = 0;
    if (disposed || document.hidden) return;
    const dt = Math.min(0.06, lastMs ? (ms - lastMs) / 1000 : 0.016);
    lastMs = ms;
    if (!reduced) elapsed += dt;
    if (pulse > 0) pulse = Math.max(0, pulse - dt * 0.9);
    const pal = applyThemePalette();

    if (gl && bgProg && ptProg) {
      gl.disable(gl.BLEND);
      gl.useProgram(bgProg.p);
      gl.bindVertexArray(emptyVao);
      gl.uniform1f(bgProg.u.uTime, elapsed);
      gl.uniform1f(bgProg.u.uAspect, width / Math.max(1, height));
      gl.uniform1f(bgProg.u.uDaylight, daylight);
      gl.uniform1f(bgProg.u.uSleep, signals.sleep);
      gl.uniform1f(bgProg.u.uHydration, signals.hydration);
      gl.uniform1f(bgProg.u.uPulse, pulse);
      gl.uniform1f(bgProg.u.uScroll, scrollDepth);
      gl.uniform2f(bgProg.u.uPointer, pointerX, pointerY);
      gl.uniform3fv(bgProg.u.uColA, pal.a);
      gl.uniform3fv(bgProg.u.uColB, pal.b);
      gl.uniform3fv(bgProg.u.uPulseCol, pulseColor);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(ptProg.p);
      gl.uniform1f(ptProg.u.uTime, elapsed);
      gl.uniform1f(ptProg.u.uAspect, width / Math.max(1, height));
      gl.uniform1f(ptProg.u.uPixel, dpr);
      gl.uniform1f(ptProg.u.uMovement, signals.movement);
      gl.uniform1f(ptProg.u.uHydration, signals.hydration);
      gl.uniform1f(ptProg.u.uDaylight, daylight);
      gl.uniform1f(ptProg.u.uScroll, scrollDepth);
      gl.uniform2f(ptProg.u.uPointer, pointerX, pointerY);
      gl.uniform3fv(ptProg.u.uStarCol, pal.star);
      gl.uniform3fv(ptProg.u.uColA, pal.a);
      const count = width < 720 ? 320 : 720;
      gl.drawArrays(gl.POINTS, 0, count);
    } else if (ctx2d) {
      const grad = ctx2d.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, '#040814');
      grad.addColorStop(1, '#0b152a');
      ctx2d.fillStyle = grad;
      ctx2d.fillRect(0, 0, width, height);
      ctx2d.fillStyle = '#dce8ff';
      for (const s of fallbackStars) {
        const px = ((s.x + elapsed * 0.008 * s.z) % 1) * width;
        const py = s.y * height;
        ctx2d.globalAlpha = 0.25 + 0.5 * s.z;
        ctx2d.fillRect(px, py, 1 + s.z, 1 + s.z);
      }
      ctx2d.globalAlpha = 1;
    }

    if (!reduced && !document.hidden) raf = requestAnimationFrame(render);
  }

  function schedule() {
    if (!disposed && !raf && !document.hidden) raf = requestAnimationFrame(render);
  }

  function onPointer(e) {
    pointerX = (e.clientX / Math.max(1, innerWidth)) * 2 - 1;
    pointerY = 1 - (e.clientY / Math.max(1, innerHeight)) * 2;
  }
  function onVisibility() {
    lastMs = 0;
    if (document.hidden && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else schedule();
  }

  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', onPointer, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  resize();
  schedule();

  return {
    update(next = {}) {
      if (typeof next.daylight === 'number') daylight = clamp01(next.daylight);
      if (typeof next.reducedMotion === 'boolean') reduced = next.reducedMotion;
      if (typeof next.scrollDepth === 'number') scrollDepth = next.scrollDepth;
      if (next.signals && typeof next.signals === 'object') {
        signals = {
          sleep: clamp01(next.signals.sleep),
          movement: clamp01(next.signals.movement),
          hydration: clamp01(next.signals.hydration),
          nourishment: clamp01(next.signals.nourishment),
          finoraStatus: ['calm', 'watch', 'review'].includes(next.signals.finoraStatus)
            ? next.signals.finoraStatus
            : signals.finoraStatus
        };
      }
      schedule();
    },
    confirmPulse(rgb) {
      pulse = 1;
      if (Array.isArray(rgb) && rgb.length === 3) pulseColor = rgb;
      schedule();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointer);
      document.removeEventListener('visibilitychange', onVisibility);
      if (gl) {
        if (bgProg) gl.deleteProgram(bgProg.p);
        if (ptProg) gl.deleteProgram(ptProg.p);
        if (emptyVao) gl.deleteVertexArray(emptyVao);
      }
    }
  };
}
