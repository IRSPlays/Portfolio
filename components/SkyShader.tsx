"use client";
import { useEffect, useRef } from "react";

// A dusk sky painted in a fragment shader: night ink up top, lavender and ear-pink clouds at the horizon,
// drifting fbm clouds and twinkling stars. Pauses when off screen.
const FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec2 uMouse; uniform float uScroll; uniform float uWarm; uniform float uLift;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x), u.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*noise(p); p*=2.03; a*=.5; } return v; }
void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 p = uv; p.x *= uRes.x / uRes.y;
  float t = uTime * 0.025;
  vec2 m = (uMouse - .5) * .06;
  float h = uv.y + uScroll * .25 + uLift;
  vec3 ink = vec3(.043,.078,.125), deep=vec3(.09,.16,.32), lav=vec3(.47,.50,.80), pink=vec3(.95,.60,.66), gold=vec3(1.,.82,.55);
  // Non-linear gradient: the bands follow a domed horizon, drift on a slow noise warp, and bloom around a low glow.
  float dx = uv.x - .5;
  float g = h + .14*dx*dx;
  g += (fbm(vec2(p.x*.9 + t*.7, h*1.8 - t*.25)) - .5) * .16;
  vec2 gp = (uv - vec2(.64 + m.x, -.06)) * vec2(uRes.x/uRes.y, 1.7);
  float glow = exp(-length(gp) * 2.6);
  g -= glow * .18;
  vec3 col = mix(pink, lav, smoothstep(.0,.38,g));
  col = mix(col, deep, smoothstep(.28,.74,g));
  col = mix(col, ink, smoothstep(.6,1.04,g));
  col = mix(col, gold, (1.-smoothstep(0.,.16+uWarm*.25,g))*(.35+uWarm*.35));
  col += vec3(1.,.66,.62) * glow * (.16 + uWarm*.2);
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
  vec2 sp = p * 90.; vec2 si = floor(sp); float r = hash(si);
  float star = step(.985, r) * smoothstep(.45, .0, length(fract(sp)-.5)) * (0.55 + .45*sin(uTime*2. + r*60.));
  col += vec3(1.,.95,.8) * star * smoothstep(.45,.85,h);
  col *= 1. - .35*pow(length(uv-.5), 2.);
  gl_FragColor = vec4(col, 1.);
}`;
const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }`;

// /letter sets the mood per screen: `warm` (0..1) adds golden light at the horizon, `lift` raises the night (positive = darker sky).
// Both default to 0, which is the site's usual sky.
export default function SkyShader({ className = "", warm = 0, lift = 0 }: { className?: string; warm?: number; lift?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const warmRef = useRef(warm), liftRef = useRef(lift);
  const redraw = useRef<() => void>(() => {});
  useEffect(() => { warmRef.current = warm; liftRef.current = lift; redraw.current(); }, [warm, lift]);

  useEffect(() => {
    const c = ref.current!;
    const gl = c.getContext("webgl", { antialias: false, premultipliedAlpha: false });
    if (!gl) { c.classList.add("no-gl"); return; }
    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { c.classList.add("no-gl"); return; }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uRes = gl.getUniformLocation(prog, "uRes"), uTime = gl.getUniformLocation(prog, "uTime");
    const uMouse = gl.getUniformLocation(prog, "uMouse"), uScroll = gl.getUniformLocation(prog, "uScroll");
    const uWarm = gl.getUniformLocation(prog, "uWarm"), uLift = gl.getUniformLocation(prog, "uLift");
    let w = warmRef.current, lf = liftRef.current;

    const dpr = 0.5; // soft clouds: render at half resolution, the browser upscales smoothly
    const resize = () => { c.width = c.clientWidth * dpr; c.height = c.clientHeight * dpr; gl.viewport(0, 0, c.width, c.height); };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(c);

    let mx = .5, my = .5, tx = .5, ty = .5, visible = true, raf = 0;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const move = (e: PointerEvent) => { tx = e.clientX / innerWidth; ty = e.clientY / innerHeight; };
    window.addEventListener("pointermove", move, { passive: true });
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf) raf = requestAnimationFrame(frame); });
    io.observe(c);
    const start = performance.now();
    let last = 0;
    function frame(now: number) {
      raf = 0;
      if (!visible) return;
      if (now - last < 33) { raf = requestAnimationFrame(frame); return; } // ~30fps is plenty for drifting clouds
      last = now;
      mx += (tx - mx) * .04; my += (ty - my) * .04;
      w = reduced ? warmRef.current : w + (warmRef.current - w) * .02;
      lf = reduced ? liftRef.current : lf + (liftRef.current - lf) * .02;
      gl!.uniform1f(uWarm, w); gl!.uniform1f(uLift, lf);
      gl!.uniform2f(uRes, c.width, c.height);
      gl!.uniform1f(uTime, reduced ? 20 : (now - start) / 1000);
      gl!.uniform2f(uMouse, mx, my);
      gl!.uniform1f(uScroll, Math.min(1, scrollY / innerHeight));
      gl!.drawArrays(gl!.TRIANGLES, 0, 3);
      if (!reduced) raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    redraw.current = () => { if (reduced && !raf) raf = requestAnimationFrame(frame); };
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); window.removeEventListener("pointermove", move); };
  }, []);

  return <canvas ref={ref} className={`sky ${className}`} aria-hidden />;
}
