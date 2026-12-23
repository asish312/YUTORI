/**
 * Curved Spacetime Warp Portal — pure procedural WebGL2 (+ Canvas 2D fallback).
 * Zero external dependencies, zero CDN, bundler-safe static module.
 *
 * Powers cinematic movement transitions:
 * - Galaxy / Solar Atlas <-> Today Sanctuary
 * - Room-to-room travel (Today <-> Life Desk <-> Observatory <-> Journal)
 * - Scroll-velocity reversible time flight inside Observatory
 *
 * Honors prefers-reduced-motion & data-motion="false" (calm instant fade fallback).
 */

/** @typedef {{direction?:number, duration?:number, accent?:[number,number,number], onPeak?:()=>void}} WarpOptions */

let singleton = /** @type {ReturnType<typeof createWarpPortal>|null} */ (null);

/** @returns {ReturnType<typeof createWarpPortal>} */
export function getWarpPortal() {
  if (singleton) return singleton;
  singleton = createWarpPortal();
  return singleton;
}

function createWarpPortal() {
  const host = document.createElement('div');
  host.className = 'warp-portal';
  host.setAttribute('aria-hidden', 'true');
  host.hidden = true;
  const canvas = document.createElement('canvas');
  canvas.className = 'warp-canvas';
  host.append(canvas);
  document.body.append(host);

  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const quiet = () => media.matches || document.documentElement.dataset.motion === 'false';

  let gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    depth: false,
    powerPreference: 'low-power'
  });
  let ctx2d = gl ? null : canvas.getContext('2d');
  /** @type {WebGLProgram|null} */
  let prog = null;
  /** @type {WebGLVertexArrayObject|null} */
  let vao = null;
  /** @type {Record<string, WebGLUniformLocation|null>} */
  const u = {};

  function initGL(/** @type {WebGL2RenderingContext} */ g) {
    /** @param {number} type @param {string} src */
    const compile = (type, src) => {
      const sh = g.createShader(type);
      if (!sh) throw Error('Warp shader failed');
      g.shaderSource(sh, '#version 300 es\nprecision highp float;\n' + src);
      g.compileShader(sh);
      if (!g.getShaderParameter(sh, g.COMPILE_STATUS))
        throw Error(g.getShaderInfoLog(sh) || 'Warp compile error');
      return sh;
    };
    const p = g.createProgram();
    if (!p) throw Error('Warp program failed');
    g.attachShader(
      p,
      compile(
        g.VERTEX_SHADER,
        `out vec2 vUv;
         void main() {
           vec2 pos = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
           vUv = pos;
           gl_Position = vec4(pos * 2.0 - 1.0, 0.0, 1.0);
         }`
      )
    );
    g.attachShader(
      p,
      compile(
        g.FRAGMENT_SHADER,
        `in vec2 vUv;
         uniform float uTime, uAspect, uIntensity, uPhase, uDir;
         uniform vec3 uAccent;
         out vec4 outCol;

         float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
         float noise(vec2 p) {
           vec2 i = floor(p), f = fract(p);
           f = f * f * (3.0 - 2.0 * f);
           return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
         }
         float fbm(vec2 p) {
           float v = 0.0, a = 0.5;
           mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
           for (int i = 0; i < 4; i++) { v += a * noise(p); p = m * p * 2.04 + 1.3; a *= 0.5; }
           return v;
         }

         // Curved spacetime wormhole inspired by deep violet/indigo/rose/gold light streaks
         vec3 sampleTunnel(vec2 p, float t, float speedShift) {
           // Subtle gravitational bend around the throat
           vec2 bend = vec2(sin(t * 0.9) * 0.14 + 0.16, cos(t * 0.65) * 0.06);
           vec2 q = p + bend * (1.0 - smoothstep(0.0, 1.2, length(p)));
           float r = max(length(q), 0.025);
           float a = atan(q.y, q.x);
           // Hyperbolic tunnel depth
           float z = 0.58 / r + speedShift;
           vec2 uv = vec2(a / 6.2831853 * 6.0 + sin(z * 0.28 + t * 0.4) * 0.35, z * 0.55);

           // Sweeping violet, cobalt, rose-magenta & warm gold nebula filaments
           float n1 = fbm(uv * vec2(1.4, 0.9) + vec2(0.0, -t * 2.2 * uDir));
           float n2 = fbm(uv * vec2(2.6, 1.5) - vec2(n1 * 0.9, t * 3.8 * uDir));
           float streak = pow(smoothstep(0.28, 0.92, n2), 2.1);

           vec3 cobalt = vec3(0.24, 0.46, 1.0);
           vec3 violet = vec3(0.68, 0.30, 0.96);
           vec3 rose = vec3(1.0, 0.42, 0.64);
           vec3 gold = vec3(1.0, 0.82, 0.48);

           float band = 0.5 + 0.5 * sin(a * 2.0 + z * 0.18 + t * 0.5);
           vec3 nebCol = mix(mix(cobalt, violet, band), mix(rose, uAccent, 0.45), pow(n1, 1.5));

           // Radial high-velocity starlight rays
           float rayAngle = a * 26.0;
           float rayId = floor(rayAngle);
           float rayF = fract(rayAngle) - 0.5;
           float rayHash = hash(vec2(rayId, 13.7));
           float rayPulse = fract(z * (0.28 + rayHash * 0.35) - t * (3.6 + rayHash * 2.4) * uDir);
           float rayLine = exp(-rayF * rayF * 34.0) * smoothstep(0.75, 0.05, rayPulse) * smoothstep(0.0, 0.06, rayPulse);
           vec3 rayCol = mix(vec3(0.78, 0.90, 1.0), mix(rose, gold, step(0.68, rayHash)), rayHash);

           // Chromatic radial depth vignette & luminous throat glow
           float throat = exp(-pow(r * 2.8, 2.0)) * 0.55;
           float rim = smoothstep(0.06, 0.28, r) * (0.35 + 0.65 * smoothstep(0.1, 1.15, r));
           vec3 col = nebCol * streak * 1.35 * rim
                    + rayCol * rayLine * (0.65 + uIntensity * 0.9) * smoothstep(0.05, 0.35, r)
                    + mix(vec3(0.05, 0.07, 0.18), vec3(0.95, 0.84, 1.0), throat) * throat * 0.72;
           return col;
         }

         void main() {
           vec2 p = (vUv * 2.0 - 1.0);
           p.x *= uAspect;
           float speedShift = uPhase * 4.2 * uDir;
           // Subtle chromatic dispersion across R/G/B along radial vector
           vec2 disp = normalize(p + vec2(0.0001)) * (0.012 + uIntensity * 0.018);
           float r = sampleTunnel(p - disp, uTime, speedShift).r;
           float g = sampleTunnel(p, uTime, speedShift).g;
           float b = sampleTunnel(p + disp, uTime, speedShift).b;
           vec3 col = vec3(r, g, b);
           // Deep space obsidian center throat for unforgettable contrast
           float hole = smoothstep(0.02, 0.19, length(p + vec2(0.12, 0.0)));
           col *= 0.22 + 0.78 * hole;
           // Soft filmic tone curve
           col = col / (1.0 + col * 0.65);
           float alpha = clamp(uIntensity * (0.72 + 0.28 * smoothstep(0.0, 0.45, length(p))), 0.0, 0.96);
           outCol = vec4(col * alpha, alpha);
         }`
      )
    );
    g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS))
      throw Error(g.getProgramInfoLog(p) || 'Warp link error');
    prog = p;
    for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) {
      const info = g.getActiveUniform(p, i);
      if (info) u[info.name] = g.getUniformLocation(p, info.name);
    }
    vao = g.createVertexArray();
  }

  if (gl) {
    try {
      initGL(gl);
    } catch {
      gl = null;
      ctx2d = canvas.getContext('2d');
    }
  }

  let width = 1,
    height = 1,
    raf = 0,
    active = false,
    startedAt = 0,
    duration = 760,
    direction = 1,
    accent = /** @type {[number,number,number]} */ ([0.68, 0.56, 1.0]),
    peakFired = false,
    /** @type {null | (()=>void)} */
    onPeak = null,
    externalIntensity = 0,
    elapsed = 0,
    lastMs = 0;

  function resize() {
    width = Math.max(1, innerWidth);
    height = Math.max(1, innerHeight);
    const economy = document.documentElement.dataset.quality === 'economy' || width < 600;
    const dpr = Math.min(devicePixelRatio || 1, economy ? 1 : 1.5);
    canvas.width = Math.ceil(width * dpr);
    canvas.height = Math.ceil(height * dpr);
    if (gl) gl.viewport(0, 0, canvas.width, canvas.height);
    if (ctx2d) ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  /** @param {number} intensity @param {number} phase */
  function drawFrame(intensity, phase) {
    if (gl && prog) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(prog);
      gl.bindVertexArray(vao);
      gl.uniform1f(u.uTime, elapsed);
      gl.uniform1f(u.uAspect, width / Math.max(1, height));
      gl.uniform1f(u.uIntensity, intensity);
      gl.uniform1f(u.uPhase, phase);
      gl.uniform1f(u.uDir, direction);
      gl.uniform3f(u.uAccent, accent[0], accent[1], accent[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else if (ctx2d) {
      ctx2d.clearRect(0, 0, width, height);
      const cx = width * 0.5,
        cy = height * 0.5;
      const g = ctx2d.createRadialGradient(cx, cy, 20, cx, cy, Math.max(width, height) * 0.65);
      g.addColorStop(0, 'rgba(18, 12, 46, ' + intensity * 0.7 + ')');
      g.addColorStop(0.55, 'rgba(104, 58, 186, ' + intensity * 0.55 + ')');
      g.addColorStop(1, 'rgba(10, 12, 28, ' + intensity * 0.9 + ')');
      ctx2d.fillStyle = g;
      ctx2d.fillRect(0, 0, width, height);
      ctx2d.save();
      ctx2d.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 64; i++) {
        const a = (i / 64) * Math.PI * 2 + phase * 0.25;
        const r0 = 28 + ((i * 19 + phase * 220) % 240);
        const r1 = r0 + 80 * intensity + 30;
        ctx2d.strokeStyle =
          i % 3 === 0
            ? 'rgba(255,156,196,' + intensity * 0.7 + ')'
            : i % 3 === 1
              ? 'rgba(130,196,255,' + intensity * 0.7 + ')'
              : 'rgba(255,214,132,' + intensity * 0.65 + ')';
        ctx2d.lineWidth = 1.1;
        ctx2d.beginPath();
        ctx2d.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx2d.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx2d.stroke();
      }
      ctx2d.restore();
    }
  }

  /** @param {number} ms */
  function tick(ms) {
    raf = 0;
    if (document.hidden) {
      host.hidden = true;
      active = false;
      externalIntensity = 0;
      return;
    }
    const dt = Math.min(0.08, lastMs ? (ms - lastMs) / 1000 : 0.016);
    lastMs = ms;
    elapsed += dt;

    let intensity = externalIntensity;
    let phase = elapsed;
    if (active) {
      const p = Math.min(1, (ms - startedAt) / duration);
      // Smooth bell curve with fast acceleration into the throat and serene landing
      intensity = Math.max(intensity, Math.sin(p * Math.PI) ** 0.78);
      phase = p * 2.4;
      if (!peakFired && p >= 0.42) {
        peakFired = true;
        onPeak?.();
      }
      if (p >= 1) {
        active = false;
        onPeak = null;
      }
    }
    if (externalIntensity > 0.004) {
      externalIntensity = Math.max(0, externalIntensity - dt * 2.8);
    } else externalIntensity = 0;

    if (!active && externalIntensity <= 0.004) {
      host.hidden = true;
      lastMs = 0;
      return;
    }
    drawFrame(intensity, phase);
    raf = requestAnimationFrame(tick);
  }

  /** @param {WarpOptions} [options] */
  function trigger(options = {}) {
    if (quiet()) {
      options.onPeak?.();
      return;
    }
    resize();
    direction = options.direction ?? 1;
    duration = options.duration ?? 760;
    accent = options.accent ?? [0.72, 0.52, 1.0];
    onPeak = options.onPeak ?? null;
    peakFired = false;
    active = true;
    startedAt = performance.now();
    lastMs = 0;
    host.hidden = false;
    if (!raf) raf = requestAnimationFrame(tick);
  }

  /** Drive subtle wormhole tunnel response during scroll travel in Observatory.
   * @param {number} velocity */
  function pulse(velocity) {
    if (quiet() || !Number.isFinite(velocity)) return;
    const mag = Math.min(0.72, Math.abs(velocity));
    if (mag < 0.03) return;
    direction = velocity >= 0 ? 1 : -1;
    externalIntensity = Math.max(externalIntensity, mag);
    if (host.hidden) {
      resize();
      host.hidden = false;
      lastMs = 0;
    }
    if (!raf) raf = requestAnimationFrame(tick);
  }

  return { trigger, pulse };
}
