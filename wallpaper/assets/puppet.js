// Cypher, alive: the full-body drawing mapped onto a bendable WebGL mesh (a tiny Live2D-style rig).
// Everything moves in the drawing's own pixel space (1005×1800), so the rig points below are measured on the art:
//   head + hair pivot on the neck, the right ear twitches, the chest breathes, the tail sways (right sweep + blue tip
//   behind the legs), and the eyelids close in the fragment shader, so blinks follow the head as it tilts.
window.PUPPET = (canvas, src = "../assets/cypher-fullbody.webp") => {
  const IW = 1005, IH = 1800;
  const RIG = {
    neck: [480, 420], ear: [612, 205], chest: [480, 980],
    tailR: [790, 1110], tailL: [335, 1430],
    eyes: [[413, 289, 21, 20], [527, 289, 34, 20]], // cx, cy, rx, ry
  };
  const VERT = `
attribute vec2 aP;
uniform vec2 uView; uniform float uK; uniform vec2 uOff;
uniform float uHead, uBreath, uTailR, uTailL, uEar, uBob, uSquash;
varying vec2 vUV;
vec2 rot(vec2 p, vec2 c, float a){ float s=sin(a), co=cos(a); p-=c; return c + vec2(p.x*co - p.y*s, p.x*s + p.y*co); }
void main(){
  vec2 p = aP; vUV = aP / vec2(${IW}., ${IH}.);
  // ear twitch (right ear only)
  float we = smoothstep(560., 640., p.x) * smoothstep(230., 150., p.y);
  p = rot(p, vec2(${RIG.ear}), uEar * we);
  // head + hair tilt around the neck
  float wh = smoothstep(470., 360., p.y);
  p = rot(p, vec2(${RIG.neck}), uHead * wh);
  p.y += uBob * wh * 6.;
  // breathing: the upper body rises and widens a touch; feet stay planted
  float wb = smoothstep(1250., 560., aP.y);
  p.y -= uBreath * 7. * wb;
  p.x = mix(p.x, ${RIG.chest[0]}. + (p.x - ${RIG.chest[0]}.) * (1. + uBreath * .012), wb);
  // tail, right sweep: bends more toward the tip
  float wr = smoothstep(770., 900., aP.x) * smoothstep(1040., 1150., aP.y) * (1. - smoothstep(1470., 1530., aP.y));
  p = rot(p, vec2(${RIG.tailR}), uTailR * wr * clamp((aP.y - 1080.) / 380., 0., 1.4));
  // tail tip behind the legs (the blue end, far left)
  float wl = smoothstep(345., 215., aP.x) * smoothstep(1270., 1330., aP.y) * (1. - smoothstep(1565., 1610., aP.y));
  p = rot(p, vec2(${RIG.tailL}), uTailL * wl * clamp((335. - aP.x) / 230., 0., 1.3));
  // squash & stretch for reactions (anchored at the feet)
  p.y = ${IH}. - (${IH}. - p.y) * (1. + uSquash);
  p.x = 480. + (p.x - 480.) * (1. - uSquash * .6);
  vec2 s = (p * uK + uOff) / uView * 2. - 1.;
  gl_Position = vec4(s.x, -s.y, 0., 1.);
}`;
  const FRAG = `
precision mediump float;
uniform sampler2D uTex; uniform float uBlink; uniform vec3 uLid0, uLid1;
varying vec2 vUV;
float lid(vec2 px, vec4 e, float b){ vec2 d = (px - e.xy) / e.zw; if (dot(d,d) > 1.6) return 0.;
  // the lid edge is a curve (◡) that sweeps down as b goes 0 → 1
  float top = e.y - e.w * 1.25 + b * e.w * 2.45 - d.x * d.x * e.w * .35 * b;
  float edge = b > .05 ? mix(2.6, 4.2, b) : 0.;
  return px.y < top ? 1. : (px.y < top + edge ? 2. : 0.); }
void main(){
  vec4 c = texture2D(uTex, vUV);
  vec2 px = vUV * vec2(${IW}., ${IH}.);
  float a = lid(px, vec4(${RIG.eyes[0]}), uBlink), b = lid(px, vec4(${RIG.eyes[1]}), uBlink);
  // only the eye itself changes: its whites, and the dark pupil in the middle (never hair, lashes or outlines)
  vec3 rgb = c.a > 0. ? c.rgb / c.a : c.rgb; float lum = dot(rgb, vec3(.3,.59,.11));
  vec2 d0 = (px - vec2(${RIG.eyes[0][0]}., ${RIG.eyes[0][1]}.)) / vec2(${RIG.eyes[0][2]}., ${RIG.eyes[0][3]}.);
  vec2 d1 = (px - vec2(${RIG.eyes[1][0]}., ${RIG.eyes[1][1]}.)) / vec2(${RIG.eyes[1][2]}., ${RIG.eyes[1][3]}.);
  bool eye = lum > .72 || (lum < .3 && min(dot(d0,d0), dot(d1,d1)) < .55 && min(abs(d0.y), abs(d1.y)) < .75);
  if (!eye) { a = 0.; b = 0.; }
  if (a == 1.) c = vec4(uLid0 * c.a, c.a); else if (b == 1.) c = vec4(uLid1 * c.a, c.a);
  if (a == 2. || b == 2.) c = vec4(vec3(.05,.07,.12) * c.a, c.a);
  gl_FragColor = c;
}`;
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: true });
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
  const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog); gl.useProgram(prog);
  // grid mesh over the drawing
  const CX = 40, CY = 72, verts = [], idx = [];
  for (let j = 0; j <= CY; j++) for (let i = 0; i <= CX; i++) verts.push(i / CX * IW, j / CY * IH);
  for (let j = 0; j < CY; j++) for (let i = 0; i < CX; i++) { const a = j * (CX + 1) + i, b = a + 1, c = a + CX + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "aP"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {}; for (const n of ["uView", "uK", "uOff", "uHead", "uBreath", "uTailR", "uTailL", "uEar", "uBob", "uSquash", "uBlink", "uLid0", "uLid1"]) U[n] = gl.getUniformLocation(prog, n);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let ready = false;
  const img = new Image(); img.src = src;
  img.onload = () => {
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    // eyelids take the colour of the fur just above each eye
    const c2 = document.createElement("canvas"); c2.width = IW; c2.height = IH; const x = c2.getContext("2d"); x.drawImage(img, 0, 0);
    const pick = (px, py) => { const d = x.getImageData(px, py, 1, 1).data; return [d[0] / 255, d[1] / 255, d[2] / 255]; };
    gl.uniform3fv(U.uLid0, pick(408, 258)); gl.uniform3fv(U.uLid1, pick(512, 256));
    ready = true;
  };

  const fit = () => { const r = Math.min(devicePixelRatio || 1, 2); canvas.width = canvas.clientWidth * r; canvas.height = canvas.clientHeight * r; };
  fit(); addEventListener("resize", fit);

  // ---- the idle performance ----
  const st = { head: 0, tailR: 0, tailL: 0, ear: 0, blink: 0, bob: 0, squash: 0, wag: 0, look: 0 };
  let nextBlink = 1.5, blinkT = -1, dbl = false, nextEar = 3, earT = -1, bounceT = -1;
  const api = {
    look: 0, // -1…1, where the cursor is
    holdBlink: null, // for checking the eyelids: 0…1 holds them there
    boop() { bounceT = 0; earT = 0; st.wag = Math.max(st.wag, 1); },
    wag(s = 1.6) { st.wag = Math.max(st.wag, s); },
    blinkNow() { blinkT = 0; dbl = false; },
    hit(clientX, clientY) { // is the cursor over the drawing (roughly)?
      const r = canvas.getBoundingClientRect(), k = r.height / IH, ox = r.left + (r.width - IW * k) / 2;
      const ix = (clientX - ox) / k, iy = (clientY - r.top) / k; return ix > 120 && ix < 900 && iy > 30 && iy < 1760;
    },
    draw(t, dt) {
      if (!ready) return;
      // blink: every 2–6 s, sometimes a double
      nextBlink -= dt; if (nextBlink < 0 && blinkT < 0) { blinkT = 0; dbl = Math.random() < .25; nextBlink = 2 + Math.random() * 4; }
      if (blinkT >= 0) { blinkT += dt; const d = .16; st.blink = blinkT < d ? Math.sin(blinkT / d * Math.PI) : 0;
        if (blinkT > d) { if (dbl) { dbl = false; blinkT = -0.12; } else blinkT = -1; } } else if (blinkT < -1) blinkT = -1;
      if (blinkT < 0 && blinkT > -1) { blinkT += dt; if (blinkT >= 0) blinkT = 0; }
      // ear flick
      nextEar -= dt; if (nextEar < 0 && earT < 0) { earT = 0; nextEar = 4 + Math.random() * 6; }
      if (earT >= 0) { earT += dt; st.ear = Math.sin(earT * 28) * Math.exp(-earT * 7) * .22; if (earT > .8) { earT = -1; st.ear = 0; } }
      // wag decays back to a lazy sway
      st.wag = Math.max(0, st.wag - dt * .6);
      const sway = Math.sin(t * 1.25) * .07 + Math.sin(t * .47) * .04, fast = Math.sin(t * 13) * .16 * Math.min(1, st.wag);
      st.tailR = sway + fast; st.tailL = Math.sin(t * 1.25 + .9) * .16 + Math.sin(t * 13 + .6) * .3 * Math.min(1, st.wag);
      // head: slow idle drift + leans toward the cursor
      st.look += (api.look - st.look) * Math.min(1, dt * 2.5);
      st.head = Math.sin(t * .55) * .025 + st.look * .07;
      // boop: squash, pop, settle
      if (bounceT >= 0) { bounceT += dt; st.squash = Math.sin(bounceT * 18) * Math.exp(-bounceT * 6) * .035; st.bob = Math.sin(bounceT * 14) * Math.exp(-bounceT * 5) * 2.5; if (bounceT > 1.2) { bounceT = -1; st.squash = 0; st.bob = 0; } }
      const W = canvas.width, H = canvas.height, k = H / IH, ox = (W - IW * k) / 2;
      gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(U.uView, W, H); gl.uniform1f(U.uK, k); gl.uniform2f(U.uOff, ox, 0);
      gl.uniform1f(U.uHead, st.head); gl.uniform1f(U.uBreath, Math.sin(t * 1.7) * .5 + .5); gl.uniform1f(U.uTailR, st.tailR); gl.uniform1f(U.uTailL, st.tailL);
      gl.uniform1f(U.uEar, st.ear); gl.uniform1f(U.uBob, st.bob); gl.uniform1f(U.uSquash, st.squash); gl.uniform1f(U.uBlink, api.holdBlink ?? st.blink);
      gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
    },
  };
  return api;
};
