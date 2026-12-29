import { random } from './celestial.mjs';

/** A repeatable 3D tree. Distance from the root is carried by each vertex
 * so that a single wave travels continuously through every fork.
 * @typedef {[number,number,number]} Vec */
function treeGeometry() {
  let seed = 710;
  const rand = () => random(seed++);
  /** @type {number[]} */
  const wood = [],
    leaves = [];
  const tau = 2 * Math.PI;
  /** Sweep a fluted tube around each segment. @param {Vec} a @param {Vec} b @param {number} r @param {number} end @param {number} distance @param {number} group */
  function tube(a, b, r, end, distance, group) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2];
    const len = Math.hypot(dx, dy, dz);
    const flat = Math.hypot(dx, dz) || 0.00001;
    const ux = dz / flat,
      uz = -dx / flat,
      vx = (uz * dy) / len,
      vy = flat / len,
      vz = (-ux * dy) / len;
    const n = r > 0.025 ? 16 : r > 0.008 ? 8 : 5;
    /** @param {number} i @param {number} side */
    function vertex(i, side) {
      const p = side ? b : a,
        d = distance + len * side;
      const angle = (tau * i) / n + d * 1.8;
      const c = Math.cos(angle),
        s = Math.sin(angle),
        nx = ux * c + vx * s,
        ny = vy * s,
        nz = uz * c + vz * s;
      const radius = (side ? end : r) * (1 + 0.1 * Math.cos(angle * 5 - d * 13));
      // Overlap tapered sections slightly to close the seams at branch bends.
      const extension = (side ? 1 : -1) * Math.min((radius * 0.43) / len, 0.32);
      wood.push(
        p[0] + nx * radius + dx * extension,
        p[1] + ny * radius + dy * extension,
        p[2] + nz * radius + dz * extension,
        nx,
        ny,
        nz,
        d,
        group,
        i / n,
        0
      );
    }
    for (let j = 0; j < n; j++) {
      vertex(j, 0);
      vertex(j, 1);
      vertex(j + 1, 0);
      vertex(j + 1, 0);
      vertex(j, 1);
      vertex(j + 1, 1);
    }
    return distance + len;
  }
  /** @param {Vec} p @param {number} d @param {number} g */
  function cluster(p, d, g) {
    const hue = rand(),
      radius = 0.043 + rand() * 0.058;
    for (let i = 0; i < 86; i++) {
      const ang = rand() * tau,
        z = rand() * 2 - 1,
        r = Math.cbrt(rand()) * radius,
        h = Math.sqrt(1 - z * z);
      const x = Math.sin(ang) * h,
        y = Math.cos(ang) * h;
      leaves.push(
        p[0] + x * r,
        p[1] + y * r * 0.69,
        p[2] + z * r,
        x,
        y,
        z,
        d + r,
        g,
        rand(),
        i === 0 ? 3 : 1 + hue * 0.8
      );
    }
  }
  /** @param {Vec} origin @param {number} az @param {number} tilt @param {number} length @param {number} radius @param {number} d @param {number} levels @param {number} g */
  function limb(origin, az, tilt, length, radius, d, levels, g) {
    let p = origin;
    for (let i = 0; i < 4; i++) {
      const step = length / 4;
      az += (rand() - 0.5) * 0.46;
      tilt += (rand() - 0.58) * 0.38;
      /** @type {Vec} */
      const q = [
        p[0] + Math.sin(tilt) * Math.cos(az) * step,
        p[1] + Math.cos(tilt) * step,
        p[2] + Math.sin(tilt) * Math.sin(az) * step
      ];
      d = tube(p, q, radius * (1 - i * 0.112), radius * (1 - (i + 1) * 0.112), d, g);
      if (i === 2 && levels > 0)
        limb(
          q,
          az + 0.55 + rand() * 0.82,
          tilt * 0.65 + rand() * 0.69,
          length * 0.73,
          radius * 0.49,
          d,
          levels - 1,
          g
        );
      p = q;
    }
    if (!levels) {
      cluster(p, d, g);
      return;
    }
    limb(
      p,
      az - 0.32 - rand() * 0.75,
      tilt * 0.68 + rand() * 0.65,
      length * (0.59 + rand() * 0.21),
      radius * 0.6,
      d,
      levels - 1,
      g
    );
    if (levels === 2) limb(p, az + 0.1, tilt * 0.45, length * 0.6, radius * 0.43, d, levels - 1, g);
  }
  for (let k = 0; k < 16; k++) {
    let d = 0;
    const a = (k * tau) / 16,
      span = 0.15 + rand() * 0.22;
    /** @type {Vec} */
    let p = [0, 0.12, 0];
    for (let i = 1; i <= 9; i++) {
      const f = i / 9,
        b = a + Math.sin(f * 7 + k) * 0.18;
      /** @type {Vec} */
      const q = [
        span * f * Math.cos(b),
        0.12 * Math.pow(1 - f, 4) - 0.014 * f,
        span * f * Math.sin(b)
      ];
      d = tube(p, q, 0.038 * (1 - f) + 0.005, 0.038 * (1 - f) + 0.001, d, k);
      p = q;
    }
  }
  /** @type {Vec} */
  let p = [0, 0, 0];
  let d = 0;
  for (let i = 1; i <= 19; i++) {
    const y = i * 0.033;
    /** @type {Vec} */
    const q = [0.037 * Math.sin(y * 13), y, 0.022 * Math.sin(y * 20)];
    const r = (/** @type {number} */ v) => 0.046 * (1 - v / 22) + 0.045 * Math.exp(-v * 0.66);
    d = tube(p, q, r(i - 1), r(i), d, -1);
    if (i >= 7 && i % 2 === 1) {
      const f = (i - 7) / 12;
      for (let k = 0; k < 2; k++) {
        const g = i - 7 + k;
        limb(
          q,
          k * Math.PI + i * 2.4 + 0.18,
          1.32 - f * 1.07,
          0.235 - f * 0.084,
          r(i) * 0.64,
          d,
          4,
          g
        );
      }
    }
    p = q;
  }
  for (let i = 0; i < 760; i++) {
    leaves.push(
      (rand() - 0.5) * 2.4,
      rand() * 1.45,
      rand() * 1.6 - 0.7,
      0,
      0,
      0,
      rand(),
      0,
      rand(),
      4
    );
  }
  return [new Float32Array(wood), new Float32Array(leaves)];
}

const vertex = `
layout(location=0) in vec3 pos;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 data;
uniform vec4 view;
uniform vec4 clock;
uniform float mirror;
out vec4 info;
out vec3 norm;
out vec3 world;
out float energy;
void main(){
 float t=clock.x,seed=data.z;
 float angle=.22*sin(.29*t)+clock.y*.38;
 mat3 orbit=mat3(cos(angle),0.,-sin(angle),0.,1.,0.,sin(angle),0.,cos(angle));
 vec3 p=pos;
 float wind=sin(t*1.45+p.x*5.+p.z*3.);
 p.x+=.021*p.y*p.y*wind;
 float wave=mod(t*.32,2.2)-.3;
 float flow=exp(-pow(abs(data.x-wave)*12.,2.));
 float memory=exp(-pow(abs(data.x-clock.w)*8.,2.));
 energy=flow*1.12+memory*2.15+((data.y>=0. && data.y<clock.z)?.46:0.);
 if(data.w>0.){
   float drift=smoothstep(.30,1.,sin(t*.54+data.x*3.2+pos.x*3.))*(.5+seed*.5);
   p+=normal*(.004*wind+.07*drift*seed);
   p.y+=.085*drift*seed;
   if(data.w>3.5){p.y=fract(p.y+t*(.015+.037*seed))*1.35;p.x+=.07*sin(t+seed*80.);}
 }
 p=orbit*p;
 norm=orbit*normal;
 world=p;
 float z=3.5-p.z;
 float sc=3.5/z;
 p.y-=p.z*.115;
 if(mirror<0.){
   p.y=-p.y*.65;
   p.x+=sin(p.y*300.+t*1.6)*.009+sin(p.y*141.-t)*.015;
 }
 vec2 xy=view.xy+vec2(p.x,p.y)*view.zw*sc;
 gl_Position=vec4((xy*2.-1.)*z,(z-3.5)*1.6,z);
 gl_PointSize=max(1.,sc*(data.w>2.5?(data.w>3.5?3.+seed*6.:19.):2.1+seed*4.8)*view.w*pixelScale);
 info=data;
}`;
const fragment = `
in vec4 info;
in vec3 norm;
in vec3 world;
in float energy;
uniform vec4 clock;
uniform float mirror;
out vec4 outputColor;
void main(){
 float seed=info.z, t=clock.x;
 vec3 gold=vec3(1.,.63,.25),ice=vec3(.32,.84,1.);
 vec3 c;
 float alpha=1.;
 if(info.w<.5){
   vec3 n=normalize(norm);
   float rim=pow(1.-abs(n.z),2.);
   float lit=max(0.,dot(n,normalize(vec3(-.7,.4,.18))));
   float vein=pow(max(0.,cos(seed*31.416-info.x*6.)),22.);
   c=vec3(.052,.056,.10)+vec3(.47,.26,.16)*lit+rim*gold*.53+ice*max(n.x,0.)*.21;
   c*=.78+.22*cos(seed*113.+info.x*24.);
   c+=gold*(.16+energy*2.3)*vein+energy*(ice*.34+gold*rim);
 }else{
   vec2 uv=gl_PointCoord*2.-1.;
   float r=length(uv);
   if(r>1.)discard;
   float flicker=.5+.5*sin(t*2.5+seed*673.);
   if(info.w>2.5){
     alpha=exp(-r*r*5.)*(.24+.65*flicker+.48*energy)+.8*exp(-r*r*60.);
     c=mix(ice,vec3(1.,.78,.46),step(.36,seed));
   }else{
     float side=smoothstep(-.48,.45,world.z);
     float light=clamp(.49+norm.y*.31+seed*.27-world.x*.32,0.,1.);
     c=mix(vec3(.18,.08,.23),vec3(1.,.49,.48),light*side+.17);
     c=mix(c,vec3(.46,.64,.98)*light, smoothstep(.1,.59,world.x)*.82);
     c+=vec3(.48,.32,.22)*pow(light,6.)+.52*energy*mix(ice,gold,seed);
     alpha=(1.-smoothstep(.35,1.,r))*(.35+.58*seed);
   }
 }
 if(mirror<0.)alpha*=.21*(.64+.36*sin(gl_FragCoord.y*2.));
 outputColor=vec4(c,alpha);
}`;
const landscape = `
uniform vec4 view;
uniform vec4 clock;
uniform vec2 size;
uniform vec2 phase;
out vec4 outputColor;
float hash(vec2 p){return fract(sin(dot(p,vec2(31.715,71.337)))*4375.72);}
float noise(vec2 p){
 vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}
void main(){
 vec2 p=(gl_FragCoord.xy/size-view.xy)/view.zw;
 float t=clock.x;
 float grain=hash(gl_FragCoord.xy);
 float haze=noise(p*3.+clock.x*.03)*.56+noise(p*8.)*.28+noise(p*29.)*.16;
 float h=length((p-vec2(-.12,.47))*vec2(1.,1.08));
 vec3 sky=vec3(.008,.026,.085)+vec3(.06,.18,.29)*exp(-h*1.5)*haze*2.;
 sky+=vec3(.9,.35,.19)*exp(-h*3.8)*(.47+haze);
 sky+=vec3(.51,.36,.23)*exp(-abs(p.y-.21)*5.)*exp(-abs(p.x)*1.4)*haze;
 float star=hash(floor(gl_FragCoord.xy*.58));
 sky+=vec3(.66,.8,1.)*smoothstep(.997,1.,star)*(.35+.31*sin(star*5000.+t))*smoothstep(.2,.75,p.y);
 // Veils of light in the far sky. The mountains and tree occlude both layers.
 float curtain=.86+.115*sin(p.x*3.2+t*.1)+.05*sin(p.x*7.-t*.17);
 float ray=noise(vec2(p.x*48.+p.y*6.,t*.17));
 float ribbon=exp(-abs(p.y-curtain)*(p.y<curtain?22.:4.))*(.3+.7*ray)*haze;
 sky+=mix(vec3(.08,.49,.51),vec3(.4,.15,.58),smoothstep(-.8,.7,p.x))*ribbon;
 vec2 moon=p-vec2(-.59,.81);
 float d=length(moon);
 // Shade a sphere using the same lunar elongation as the Today header.
 vec2 q=moon/.067;
 float depth=sqrt(max(0.,1.-dot(q,q)));
 float light=dot(vec2(q.x,depth),phase);
 float disk=1.-smoothstep(.065,.069,d);
 float maria=.63+.24*noise(q*3.)+.13*noise(q*11.);
 float lit=.06+.94*smoothstep(-.04,.04,light)*maria;
 float strength=(1.+phase.y)*.5;
 sky=mix(sky,vec3(.83,.92,1.)*lit,disk);
 sky+=vec3(.78,.91,1.)*(.25*exp(-d*8.)+.09*exp(-d*2.))*strength;
 for(int i=0;i<4;i++){
   float f=float(i);
   float u=p.x+f*7.+clock.y*.022*f;
   float ridge=.18-.042*f+.28*min(1.,abs(p.x)*.96)*noise(vec2(u*3.,f));
   ridge+=.085*noise(vec2(u*9.,0.))+.04*noise(vec2(u*30.,f))+.012*noise(vec2(u*130.,f));
   sky=mix(sky,mix(vec3(.04,.09,.14),sky,.54-.13*f)+vec3(.07,.055,.07)*exp(-abs(p.y-ridge)*17.),smoothstep(0.,.006,ridge-p.y));
 }
 float shore=.044;
 if(p.y<shore){
   float v=shore-p.y;
   float rip=noise(vec2(p.x*16.,p.y*280.+t*1.38));
   float rings=length(vec2(p.x,p.y*6.))-.05*rip;
   sky=vec3(.012,.045,.092)+vec3(.28,.45,.53)*rip*exp(-v*6.-abs(p.x)*2.);
   sky+=vec3(1.,.64,.31)*pow(rip,3.)*exp(-abs(p.x)*7.-v*1.8);
   sky+=vec3(.43,.73,.93)*pow(.5+.5*cos(rings*46.-t*2.),16.)*exp(-rings*2.)*.48;
   sky+=vec3(.5,.83,1.)*strength*pow(rip,3.)*exp(-abs(moon.x)*13.-v*3.);
   float isle=length(vec2(p.x,p.y*6.));
   sky=mix(sky,vec3(.035,.04,.055)+haze*vec3(.16,.10,.07),1.-smoothstep(.25,.36,isle+.035*rip));
 }
 sky+=vec3(.68,.42,.18)*exp(-length(p*vec2(1.,3.))*9.)*(.65+.22*sin(2.*t));
 outputColor=vec4(sky+.018*(grain-.5),1.);
}`;

/** Lazily allocate one persistent scene. The existing Canvas painter is the fallback.
 * @param {HTMLElement} layer */
export function mountGrove(layer) {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
  if (!gl) return null;
  const g = gl;
  /** @param {string} vert @param {string} frag */
  function program(vert, frag) {
    const p = g.createProgram();
    if (!p) throw Error('WebGL program unavailable');
    for (const type of [g.VERTEX_SHADER, g.FRAGMENT_SHADER]) {
      const s = g.createShader(type);
      if (!s) throw Error('Shader unavailable');
      g.shaderSource(
        s,
        '#version 300 es\nprecision highp float;\n' + (type === g.VERTEX_SHADER ? vert : frag)
      );
      g.compileShader(s);
      if (!g.getShaderParameter(s, g.COMPILE_STATUS))
        throw Error(g.getShaderInfoLog(s) || 'Invalid shader');
      g.attachShader(p, s);
      g.deleteShader(s);
    }
    g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error('Grove link failed');
    return p;
  }
  const sky = program(
    'void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}',
    landscape
  );
  const tree = program('uniform float pixelScale;\n' + vertex, fragment);
  const meshes = treeGeometry().map((array) => {
    const vao = g.createVertexArray();
    g.bindVertexArray(vao);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, array, g.STATIC_DRAW);
    for (let i = 0; i < 3; i++) {
      g.enableVertexAttribArray(i);
      g.vertexAttribPointer(i, i === 2 ? 4 : 3, g.FLOAT, false, 40, i * 12);
    }
    return { vao, count: array.length / 10 };
  });
  canvas.className = 'grove-3d';
  layer.append(canvas);
  let previous = 0,
    lastBloom = '',
    flash = -10;
  canvas.addEventListener('webglcontextlost', () => canvas.remove());
  /** @param {number} t @param {number} branches @param {number} pointer @param {boolean} economy @param {number} elongation */
  return function paint(t, branches, pointer, economy, elongation) {
    if (g.isContextLost()) return false;
    const scale = Math.min(devicePixelRatio || 1, economy ? 1 : 1.6);
    const w = Math.round(layer.clientWidth * scale),
      h = Math.round(layer.clientHeight * scale);
    if (!w || !h) return false;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      g.viewport(0, 0, w, h);
    }
    const bloom = document.documentElement.dataset.reflectionPulse || '';
    if (branches > previous || (bloom && bloom !== lastBloom)) flash = t;
    lastBloom = bloom;
    previous = branches;
    const phone = innerWidth <= 950;
    const unit = Math.min(h * (phone ? 0.56 : 0.59), w * (phone ? 0.75 : 0.405));
    const view = [phone ? 0.5 : 0.708, phone ? 0.222 : 0.228, unit / w, unit / h];
    const clock = [t, pointer, branches, t ? (t - flash) * 0.56 : -1];
    g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
    g.disable(g.DEPTH_TEST);
    g.disable(g.BLEND);
    g.bindVertexArray(null);
    for (const p of [sky, tree]) {
      g.useProgram(p);
      g.uniform4fv(g.getUniformLocation(p, 'view'), view);
      g.uniform4fv(g.getUniformLocation(p, 'clock'), clock);
      if (p === sky) {
        g.uniform2f(g.getUniformLocation(p, 'size'), w, h);
        g.uniform2f(g.getUniformLocation(p, 'phase'), Math.sin(elongation), -Math.cos(elongation));
        g.drawArrays(g.TRIANGLES, 0, 3);
      }
    }
    g.uniform1f(g.getUniformLocation(tree, 'pixelScale'), Math.max(0.73, unit / 510));
    g.enable(g.BLEND);
    g.enable(g.DEPTH_TEST);
    for (const side of [-1, 1]) {
      g.uniform1f(g.getUniformLocation(tree, 'mirror'), side);
      g.depthMask(side === 1);
      g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA);
      g.bindVertexArray(meshes[0].vao);
      g.drawArrays(g.TRIANGLES, 0, meshes[0].count);
      g.depthMask(false);
      g.bindVertexArray(meshes[1].vao);
      g.drawArrays(g.POINTS, 0, meshes[1].count);
    }
    g.depthMask(true);
    return true;
  };
}
