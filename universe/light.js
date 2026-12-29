// A transparent WebGL layer for emissive material and moving ice. Everything
// essential (including picking) also works with the 2D renderer alone.
function lightPass(canvas, art) {
  const gl = canvas.getContext('webgl2', {
    failIfMajorPerformanceCaveat: true,
    alpha: true,
    depth: false,
    antialias: false,
    premultipliedAlpha: true
  });
  if (!gl || !art.sun) return null;
  function program(vertex, fragment) {
    const p = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment]
    ]) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, '#version 300 es\nprecision highp float;\n' + source);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
      gl.attachShader(p, sh);
      gl.deleteShader(sh);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const values = {};
    for (let j = 0; j < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); j++) {
      const { name } = gl.getActiveUniform(p, j);
      values[name] = gl.getUniformLocation(p, name);
    }
    return { p, ...values };
  }
  const shared = `
    uniform vec3 sun, earth, saturn;
    uniform vec2 view;
    uniform float t;
    vec2 ndc(vec2 p){return (p/view-.5)*vec2(2.,-2.);}
    float hash(float v){
      vec3 p=fract(vec3(v)*vec3(.1031,.11369,.13787));
      p+=dot(p,p.yzx+19.19);
      return fract((p.x+p.y)*p.z);
    }
  `;
  const particles = program(
    shared +
      `
    uniform vec2 pan, phases, lightDir;
    uniform vec3 activity, focus;
    uniform vec4 tracks;
    uniform float tilt, pixel, ringTilt, reveal;
    uniform int layer;
    out vec4 color;
    const float tau=6.2831853;
    mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
    void main(){
      float id=float(gl_InstanceID*64+gl_VertexID)+float(layer)*3571.;
      vec4 h=vec4(hash(id+.2),hash(id+147.1),hash(id+67.3),hash(id+533.2));
      vec2 p;
      float size=.55+h.z,alpha=0.;
      vec3 tint=vec3(1.,.76,.43);
      if(layer==0){
        float r=1.18+1.08*h.x;
        float a=h.y*tau-t*.48/pow(r,1.5);
        vec2 local=vec2(cos(a),sin(a)*.285)*r;
        vec3 pos=vec3(local,sin(a)*r*.95853);
        float ray=min(0.,dot(pos,vec3(lightDir,.42)));
        float shadow=(1.-smoothstep(.8,1.2,r*r-ray*ray))*smoothstep(0.,.2,-dot(local,lightDir));
        float bands=.68+.17*sin(r*120.)+.15*sin(r*230.);
        if((r>1.9&&r<1.96)||(r>1.38&&r<1.395)||(r>2.08&&r<2.1))bands*=.045;
        if(r<1.31||r>1.96)bands*=.52;
        float sparkle=pow(max(0.,sin(t*1.6+h.w*tau)),28.)*h.z;
        float grazing=1.-abs(dot(normalize(local),lightDir));
        alpha=bands*(.38+sparkle*grazing*.32);
        // Realistic Cassini pale champagne / ivory ice tint.
        tint=mix(vec3(.78,.70,.58),vec3(.96,.92,.84),h.w*.68+sparkle*.32);
        tint*=1.-shadow;
        tint*=1.-.36*smoothstep(0.,.6,-dot(local,lightDir));
        size=clamp(saturn.z/48.,.9,1.65)*(.72+.48*h.w+sparkle*.3);
        if(pos.z<0.&&length(local)<1.)alpha=0.;
        p=saturn.xy+rot(ringTilt)*local*saturn.z;
      }else if(layer==1){
        // Keep space calm around the Sun — no pulsing wind waves radiating out.
        p=sun.xy;
        alpha=0.;
      }else if(layer==2){
        bool family=h.z<.5;
        float amount=family?activity.y:activity.z;
        float age=fract(h.x+t*(.045+.05*amount));
        vec2 axes=family?tracks.xy:tracks.zw;
        float a=(family?phases.x:phases.y)+age*.4;
        p=sun.xy+rot(tilt)*(axes*vec2(cos(a),sin(a))*(1.+(h.w-.5)*(.015+.035*age)));
        tint=family?vec3(.58,.82,1.):vec3(.95,.87,.72);
        alpha=(.03+.14*amount)*(1.-age)*(1.-age);
      }else{
        // Crisp distant pinpoint stars only — no heavy floating orange dust puffs.
        float z=floor(h.w*3.)*.22;
        p=fract(h.xy+vec2(.00018,.00009)*t*(.18+z))*(view+80.)-40.+pan*(6.+z*z*24.);
        vec3 target=focus.x>max(focus.y,focus.z)?sun:(focus.y>focus.z?earth:saturn);
        float power=max(focus.x,max(focus.y,focus.z));
        vec2 d=(p-target.xy)/target.z;
        float pull=power*(1.-smoothstep(1.1,2.3,length(d)));
        if(layer==4){
          size=1.;
          alpha=0.;
        }else{
          // Every star travels along its own independent 2D vector & subtle orbital loop!
          float dir=h.w*tau;
          vec2 vel=vec2(cos(dir),sin(dir))*(.003+.009*h.z)*(.35+z);
          vec2 swirl=vec2(sin(t*.25+h.x*tau),cos(t*.21+h.y*tau))*.007*(.4+z);
          p=fract(h.xy+vel*t+swirl)*(view+80.)-40.+pan*(8.+z*z*28.);
          float twinkle=.5+ .5*sin(t*(.85+h.w*2.4)+h.x*37.+h.y*19.);
          size=.52+z*.7+pow(h.z,3.)*2.1;
          alpha=(.055+.36*pow(h.z,2.3))*twinkle+.12*pull;
        }
        tint=mix(vec3(.74,.85,1.),vec3(1.,.9,.76),h.w);
      }
      if(layer!=0 && (distance(p,earth.xy)<earth.z || distance(p,saturn.xy)<saturn.z || distance(p,sun.xy)<sun.z))alpha=0.;
      color=vec4(tint,alpha*reveal);
      gl_Position=vec4(ndc(p),0.,1.);
      gl_PointSize=max(1.,size*pixel);
    }`,
    `
    in vec4 color;out vec4 result;
    void main(){
      vec2 q=gl_PointCoord*2.-1.;
      float a=color.a*pow(max(0.,1.-dot(q,q)),2.);
      result=vec4(color.rgb*a,a);
    }`
  );
  const plasma = program(
    shared +
      `
    out vec2 uv;
    void main(){
      uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;
      gl_Position=vec4(ndc(sun.xy+sun.z*uv),0.,1.);
    }`,
    `
    uniform sampler2D surface;
    uniform float heat,t;
    in vec2 uv;
    out vec4 result;
    // AgX inset, log exposure, fitted contrast curve and outset to display RGB.
    vec3 agx(vec3 v){
      v=mat3(.842479,.042328,.042375,.078433,.878469,.078434,.079223,.079166,.879142)*v;
      vec3 x=clamp((log2(max(v,vec3(.0001)))+12.47393)/16.5,0.,1.);
      vec3 x2=x*x,x4=x2*x2;
      v=15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;
      v=mat3(1.19688,-.052896,-.052972,-.09802,1.1519,-.098043,-.09903,-.09896,1.15107)*v;
      return mix(vec3(dot(v,vec3(.2126,.7152,.0722))),v,1.42);
    }
    float hash2(vec2 p){
      return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);
    }
    float vnoise(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      float a=hash2(i),b=hash2(i+vec2(1.,0.)),c=hash2(i+vec2(0.,1.)),d=hash2(i+vec2(1.,1.));
      return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
    }
    void main(){
      float r=length(uv);if(r>1.) discard;
      float z=sqrt(max(0.,1.-r*r));
      vec2 p=vec2(atan(uv.x,z)/6.2831853,asin(uv.y)/3.141593)+.5;
      p.x+=.007*t;
      // Subtle organic convective drift + crisp high-frequency procedural granulation
      // so the Sun stays razor-sharp at every zoom level.
      vec2 flow=texture(surface,p*2.+vec2(.004,-.006)*t).rg-.5;
      vec2 q=p+.0035*flow;
      float base=texture(surface,q).g;
      float fine=texture(surface,q*2.75+vec2(.009,-.005)*t).g;
      float g1=vnoise(q*vec2(95.,48.)+vec2(t*.08,-t*.05));
      float g2=vnoise(q*vec2(210.,105.)+vec2(-t*.12,t*.09));
      float gran=(g1*.6+g2*.4-.5)*.28;
      float f=clamp(base*.68+fine*.24+gran+(fine-.5)*.22,0.,1.);
      float hot=smoothstep(.26,.94,f);
      // Crisp, rich fiery amber-orange-gold Sun matching sun.webp (zero blur bloom).
      vec3 hdr=vec3(.72+3.4*hot,.08+1.38*hot*hot,.006+.24*pow(hot,3.1))*(.66+.34*pow(z,.58));
      hdr+=vec3(1.,.58,.14)*pow(1.-z,4.8)*(.48+heat*.35);
      // Razor-clean subpixel anti-aliased limb edge.
      float edge=smoothstep(1.,.992,r);
      vec3 col=agx(hdr);
      result=vec4(col*edge,edge);
    }`
  );
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art.sun);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  let failed = false;
  canvas.addEventListener('webglcontextlost', () => {
    failed = true;
    canvas.hidden = true;
  });
  return function draw(model, t, pan, history, low, focus, reveal, q, w, h) {
    if (failed || gl.isContextLost()) return false;
    const width = Math.ceil(q * w),
      height = Math.ceil(q * h);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
    const [s, e, f] = model.bodies;
    const angle = -0.36 + 0.045 * sin(t * 0.12);
    const a = Math.atan2(s.y - f.y, s.x - f.x) - angle;
    const radial = sqrt(1 - finoraLight ** 2);
    gl.clear(gl.COLOR_BUFFER_BIT);
    for (const pass of [plasma, particles]) {
      gl.useProgram(pass.p);
      gl.uniform2f(pass.view, w, h);
      gl.uniform1f(pass.t, t);
      gl.uniform3f(pass.sun, s.x, s.y, s.r);
      if (pass === plasma) {
        gl.uniform1f(pass.heat, focus[0]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        continue;
      }
      gl.uniform3f(pass.earth, e.x, e.y, e.r);
      gl.uniform3f(pass.saturn, f.x, f.y, f.r);
      gl.uniform2f(pass.lightDir, cos(a) * radial, sin(a) * radial);
      gl.uniform1f(pass.ringTilt, angle);
      gl.uniform1f(pass.tilt, model.tilt);
      gl.uniform1f(pass.pixel, q);
      gl.uniform1f(pass.reveal, reveal);
      gl.uniform2f(pass.pan, pan.x, pan.y);
      gl.uniform3fv(pass.focus, focus);
      gl.uniform3fv(pass.activity, history.activity);
      gl.uniform2f(pass.phases, model.phases[0], model.phases[1]);
      gl.uniform4f(pass.tracks, model.ax, model.ay, model.outerX, model.outerY);
      const counts =
        low || Math.min(w, h) < 600
          ? [14000, 0, 750, 1400, 0]
          : [48000, 0, 2200, 6200, 0];
      for (let i = 0; i < counts.length; i++) {
        if (!counts[i]) continue;
        gl.uniform1i(pass.layer, i);
        const batch = i === 4 ? 1 : 64;
        gl.drawArraysInstanced(gl.POINTS, 0, batch, Math.ceil(counts[i] / batch));
      }
    }
    return true;
  };
}
