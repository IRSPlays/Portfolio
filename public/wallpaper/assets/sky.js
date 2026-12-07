// The portfolio's dusk sky shader (components/SkyShader.tsx), ported to plain JS for Wallpaper Engine.
// Added: uGlow (0 = deep night, 1 = full dusk; follows the clock by default) and uEnergy (music / mood pulse).
window.SKY = (canvas, opts = {}) => {
  const FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec2 uMouse; uniform float uGlow; uniform float uEnergy; uniform float uLift;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x), u.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*noise(p); p*=2.03; a*=.5; } return v; }
void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 p = uv; p.x *= uRes.x / uRes.y;
  float t = uTime * 0.025;
  vec2 m = (uMouse - .5) * .06;
  float h = uv.y + uLift;
  vec3 ink = vec3(.043,.078,.125), deep=vec3(.09,.16,.32), lav=vec3(.47,.50,.80), pink=vec3(.95,.60,.66), gold=vec3(1.,.82,.55), mint=vec3(.49,.95,.69);
  vec3 col = mix(pink, lav, smoothstep(.0,.35,h));
  col = mix(col, deep, smoothstep(.3,.72,h));
  col = mix(col, ink, smoothstep(.62,1.,h));
  col = mix(col, gold, (1.-smoothstep(0.,.16,h))*.35);
  float c1 = fbm(p*vec2(1.6,3.2) + vec2(t*1.2, 0.) + m*2.);
  float c2 = fbm(p*vec2(3.,5.5) + vec2(-t*.8, t*.2) + m*4. + 7.);
  float band = smoothstep(.75,.05,h);
  float cl = smoothstep(.48,.8,c1) * band;
  float cl2 = smoothstep(.55,.85,c2) * band * .8;
  vec3 cloudCol = mix(vec3(1.,.78,.82), vec3(.80,.84,1.), smoothstep(.1,.6,h));
  col = mix(col, cloudCol, cl*.55);
  col = mix(col, vec3(1.,.9,.92), cl2*.35);
  float streak = smoothstep(.62,.9, fbm(vec2(p.x*.7 - t*2., p.y*14.)));
  col += vec3(.95,.55,.70) * streak * band * .12;
  // night: pull the horizon colours down toward ink, keep a faint mint aurora
  vec3 night = mix(ink, deep*.7, smoothstep(.9,.0,h)) + mint * cl * .06 + vec3(.05,.08,.16)*cl2;
  col = mix(night, col, uGlow);
  col += mint * uEnergy * .22 * (1.-smoothstep(.0,.5,h)) * (.6+.4*c1);
  vec2 sp = p * 90.; vec2 si = floor(sp); float r = hash(si);
  float star = step(.985, r) * smoothstep(.45, .0, length(fract(sp)-.5)) * (0.55 + .45*sin(uTime*2. + r*60.));
  col += vec3(1.,.95,.8) * star * smoothstep(.45 - (1.-uGlow)*.35,.85,h) * (1. + uEnergy);
  col *= 1. - .35*pow(length(uv-.5), 2.);
  gl_FragColor = vec4(col, 1.);
}`;
  const gl = canvas.getContext("webgl", { antialias: false, premultipliedAlpha: false });
  if (!gl) return { set() {}, glowFor() { return 1; } };
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, "attribute vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }"));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {}; for (const n of ["uRes", "uTime", "uMouse", "uGlow", "uEnergy", "uLift"]) U[n] = gl.getUniformLocation(prog, n);
  const scale = opts.scale ?? 0.5;
  const fit = () => { canvas.width = canvas.clientWidth * scale; canvas.height = canvas.clientHeight * scale; gl.viewport(0, 0, canvas.width, canvas.height); };
  fit(); addEventListener("resize", fit);
  const state = { glow: null, energy: 0, lift: opts.lift ?? 0 };
  // dusk peaks ~19:00, faint dawn ~6:30, deep night 1–4am, a calm blue-ink day
  const glowFor = (h) => Math.max(0.18, Math.exp(-((h - 19) ** 2) / 3.2), 0.7 * Math.exp(-((h - 6.5) ** 2) / 1.6), h > 8 && h < 17 ? 0.55 : 0);
  return {
    set(o) { Object.assign(state, o); },
    glowFor,
    draw(t, mx, my) {
      const h = new Date().getHours() + new Date().getMinutes() / 60;
      gl.uniform2f(U.uRes, canvas.width, canvas.height); gl.uniform1f(U.uTime, t);
      gl.uniform2f(U.uMouse, mx, my); gl.uniform1f(U.uGlow, state.glow ?? glowFor(h));
      gl.uniform1f(U.uEnergy, state.energy); gl.uniform1f(U.uLift, state.lift);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
};
