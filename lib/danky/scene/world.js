// The world he walks through: rice fields, a sea bridged by photographs, a harbour city.
import * as THREE from 'three'
import { sin, cos, abs, min, max, PI, exp, hypot, clamp, mix, ss, damp, air, dress } from './actor.js'
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const C = (c) => new THREE.Color(c)
let seed = 11
export const R = () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}
export const LEN = 112,
  PIER = 43,
  LAND = 88,
  WATER = -0.24 // metres along the walk
export const pathX = (z) => sin(z * 0.075) * 2.1 * ss(3, 14, z) * (1 - ss(90, 104, z))
const hash = (x, y) => {
  const s = sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}
const noise = (x, y) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    f = x - i,
    g = y - j,
    u = f * f * (3 - 2 * f),
    v = g * g * (3 - 2 * g)
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v)
}

/* ---- time of day: hand-picked keys along the walk, blended without straight lines ---- */
//            s    zenith     mid        horizon    sun glow   sun colour power  elev  azim  hemi sky   hemi grd  pow stars exposure
const KEYS = [
  [-6, '#04101f', '#0a2238', '#1d4660', '#2f6a7a', '#9cc8ff', 0.55, 0.62, 2.6, '#5f8fc0', '#16222c', 0.62, 0.85, 1.0],
  [0, '#2f6da6', '#8fc0d8', '#ffe0bd', '#ffb27a', '#ffd2a0', 2.7, 0.16, -1.0, '#a6cdec', '#7a6a48', 0.95, 0, 1.0],
  [16, '#2a7fca', '#7fc0ea', '#e9f1ea', '#fff0cf', '#fff0d6', 3.6, 0.62, -0.85, '#b5dbfa', '#7d8450', 1.1, 0, 1.0],
  [38, '#1f79c8', '#74bfec', '#dff0f2', '#fff6df', '#fff2dc', 3.8, 0.82, -0.5, '#b9e0ff', '#7f8a6a', 1.1, 0, 1.0],
  [54, '#2a76b4', '#86bcd6', '#ffe2b0', '#ffc27a', '#ffdba6', 3.5, 0.34, 0.75, '#b3d2ea', '#8a7a5a', 0.95, 0, 1.0],
  [68, '#2a5f92', '#b79a94', '#ffbe7a', '#ff7a34', '#ffa968', 3.0, 0.085, 0.62, '#96aecb', '#8a5a44', 0.8, 0.05, 1.0],
  [80, '#0f2a4c', '#3a6580', '#dc9a74', '#e0683c', '#ff9c6e', 0.9, 0.0, 0.6, '#5f86ad', '#3a3a44', 0.62, 0.45, 1.05],
  [92, '#051226', '#0d2a45', '#2a5266', '#3c6a76', '#a9ccff', 0.75, 0.7, 2.5, '#4d77a6', '#2c2a2a', 0.55, 0.8, 1.1],
  [112, '#040d1c', '#0a2239', '#1f4356', '#2f5a66', '#a9ccff', 0.75, 0.75, 2.5, '#4a72a2', '#2a2828', 0.55, 0.9, 1.1],
].map((k) => k.map((v) => (typeof v === 'string' ? C(v) : v)))
export const sky = {
  uZen: { value: C('#000') },
  uMid: { value: C('#000') },
  uHor: { value: C('#000') },
  uGlow: { value: C('#000') },
  uSun: { value: V(0, 1, 0) },
  uStar: { value: 0 },
  uBeat: { value: -1 },
  uBeatA: { value: 0 },
  uDay: { value: 1 },
}
export const SKYFN = `uniform vec3 uZen,uMid,uHor,uGlow,uSun;uniform float uStar,uDay;
  float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
  float fb(vec2 p){float a=0.,b=.5;for(int i=0;i<4;i++){a+=b*vn(p);p=p*2.03+vec2(17.,9.);b*=.5;}return a;}
  vec3 skyBase(vec3 d){float y=max(d.y,0.);float az=dot(normalize(d.xz+1e-5),normalize(uSun.xz+1e-5))*.5+.5;
    float a=1.-exp(-y*mix(3.6,3.0,az*az)),b=exp(-y*mix(10.,6.4,az*az*az));                  // non-linear, and different on the sun's side
    vec3 c=mix(uMid,uZen,pow(a,1.25));c=mix(c,uHor,b*(.62+.38*az));float g=max(dot(d,uSun),0.);
    c+=uGlow*(pow(g,6.)*.28+pow(g,42.)*.55)*mix(1.,exp(-y*2.),.5);return c;}`
const _a = C('#000')
export function setTime(s, lights, dark = 0) {
  let i = 0
  while (i < KEYS.length - 2 && s > KEYS[i + 1][0]) i++
  const A = KEYS[i],
    B = KEYS[i + 1],
    t = ss(0, 1, (s - A[0]) / (B[0] - A[0])),
    c = (k, o) => o.copy(A[k]).lerp(B[k], t),
    n = (k) => mix(A[k], B[k], t)
  c(1, sky.uZen.value)
  c(2, sky.uMid.value)
  c(3, sky.uHor.value)
  c(4, sky.uGlow.value)
  const el = n(7),
    az = n(8)
  const sd = sky.uSun.value.set(sin(az) * cos(el), sin(el), cos(az) * cos(el)).normalize()
  sky.uStar.value = n(12)
  sky.uDay.value = 1 - ss(66, 88, s) * (s > 0 ? 1 : 0) - (s < 0 ? 1 - ss(-6, 0, s) : 0)
  const { sun, hemi } = lights
  c(5, sun.color)
  sun.intensity = n(6)
  sun.dir.set(sd.x, max(sd.y, 0.17), sd.z).normalize()
  c(9, hemi.color)
  c(10, hemi.groundColor)
  hemi.intensity = n(11) * 1.5
  if (dark > 0) {
    for (const u of ['uZen', 'uMid', 'uHor', 'uGlow']) sky[u].value.multiplyScalar(1 - dark * 0.55)
    sky.uStar.value = mix(sky.uStar.value, 1.6, dark)
  }
  air.uFogA.value.copy(sky.uHor.value).lerp(sky.uMid.value, 0.45)
  air.uFogB.value.copy(sky.uHor.value).lerp(sky.uGlow.value, 0.4)
  air.uFogFar.value = mix(150, 105, ss(60, 80, s))
  lights.exposure = n(13)
  lights.night = 1 - sky.uDay.value
}
/* the heartbeat from his banner, as a constellation */
export const ECG = [
  [-1, 0.0],
  [-0.72, 0],
  [-0.6, 0.05],
  [-0.5, 0],
  [-0.4, 0],
  [-0.34, -0.07],
  [-0.24, 0.5],
  [-0.14, -0.26],
  [-0.06, 0],
  [0.06, 0],
  [0.18, 0.12],
  [0.3, 0],
  [0.46, 0],
  [0.52, -0.05],
  [0.6, 0.3],
  [0.68, -0.14],
  [0.75, 0],
  [1, 0],
]

export function build(scene, { q = 1, hand = 'cursive' } = {}) {
  seed = 11
  const W = { tick: [], prints: [], lampPos: [] }
  const M = (o, k) => dress(new THREE.MeshStandardMaterial({ roughness: 0.85, ...o }), k || 'std')
  const add = (g, m, x = 0, y = 0, z = 0, cast = 1) => {
    const o = new THREE.Mesh(g, m)
    o.position.set(x, y, z)
    o.castShadow = !!cast
    o.receiveShadow = true
    scene.add(o)
    return o
  }
  /* sky */
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(400, 48, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { ...sky, uT: air.uT },
      vertexShader:
        'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader:
        SKYFN +
        `varying vec3 d;uniform float uT;void main(){vec3 v=normalize(d);vec3 c=skyBase(v);float y=v.y;
      vec2 p=v.xz/(abs(y)+.12);float cl=fb(p*vec2(.55,1.5)+vec2(uT*.006,0.));float w=smoothstep(.5,.86,cl+.12*vn(p*7.))*smoothstep(.02,.22,y);float az=pow(max(dot(v,uSun),0.),3.);
      c=mix(c,mix(uHor,vec3(1.),.45*uDay)+uGlow*az*.5,w*mix(.10,.72,uDay));                      // thin high cloud
      if(uStar>.01){vec2 g=vec2(atan(v.x,v.z)*26.,asin(v.y)*30.);vec2 id=floor(g);float r=h21(id);vec2 o=vec2(h21(id+3.),h21(id+9.))*.7+.15;float D=length((fract(g)-o)*vec2(cos(v.y*1.4),1.));float m=step(.52,r)*pow(h21(id+5.),3.);
        c+=vec3(.8,.92,1.)*smoothstep(.13,.0,D)*(m*2.6+.12*step(.4,r))*(.75+.25*sin(uT*(1.+r*3.)+r*50.))*uStar*smoothstep(.02,.25,y);
        float mw=exp(-pow((v.y-.5-v.x*.45)*2.6,2.))*fb(p*2.2+4.);c+=vec3(.16,.26,.36)*mw*mw*1.4*uStar*smoothstep(.1,.5,y);}
      if(y<0.)c=mix(c,uHor*.8,smoothstep(0.,-.1,y));gl_FragColor=vec4(c,1.);}`,
    }),
  )
  dome.renderOrder = -9
  dome.frustumCulled = false
  scene.add(dome)
  W.dome = dome

  /* ground: one sheet; the paddies and the sea bed are simply below the water line */
  const bund = (x, z) => {
    const u = (x + hash(Math.floor(z / 9), 3) * 4) / 7.5,
      v = z / 9
    return min(abs(u - Math.round(u)) * 7.5, abs(v - Math.round(v)) * 9)
  }
  const H = (W.height = (x, z) => {
    const d = abs(x - pathX(z))
    if (z < PIER + 6) {
      const edge = ss(PIER - 3, PIER + 2, z + (noise(x * 0.25, z * 0.2) - 0.5) * 5),
        b = bund(x, z),
        pad = -0.5 + 0.52 * (1 - ss(0.32, 0.75, b)),
        road = 1 - ss(1.35, 2.3, d + (noise(x, z) - 0.5) * 0.5),
        hill = ss(34, 80, abs(x)) * (7 + noise(x * 0.05, z * 0.05) * 14) * (1 - ss(10, 46, z))
      let h = mix(pad, 0.02, road) + hill
      h += (noise(x * 2.3, z * 2.3) - 0.5) * 0.05 * (1 - road * 0.6)
      return mix(h, -1.6, edge)
    }
    return z < LAND - 1 ? -1.6 : -0.6
  })
  {
    const nx = 150,
      nz = 170,
      g = new THREE.PlaneGeometry(1, 1, nx, nz),
      p = g.attributes.position,
      col = new Float32Array(p.count * 3),
      c = C('#000')
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) * 2,
        z = mix(-34, PIER + 8, p.getY(i) + 0.5),
        x = Math.sign(u) * (abs(u) ** 2.4 * 92 + abs(u) * 8) + pathX(z),
        y = H(x, z)
      p.setXYZ(i, -x + 2 * pathX(z), H(-x + 2 * pathX(z), z), z)
      const X = -x + 2 * pathX(z),
        d = abs(X - pathX(z)),
        n = noise(X * 0.9, z * 0.9),
        road = 1 - ss(0.95, 1.7, d + (noise(X * 1.7, z * 1.7) - 0.5) * 0.9)
      c.set('#6f8f3a')
        .lerp(C('#9aa84a'), n)
        .lerp(C('#4c5a34'), ss(-0.1, -0.4, H(X, z)))
      c.lerp(C('#b98d5e').lerp(C('#8f6a45'), noise(X * 4, z * 4)), road)
      c.lerp(C('#3f6b45'), ss(30, 70, abs(X)))
      c.lerp(C('#d9bd8a'), ss(PIER - 6, PIER - 2, z) * 0.8)
      col.set([c.r, c.g, c.b], i * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.computeVertexNormals()
    const o = add(g, M({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), 0, 0, 0, 0)
    o.frustumCulled = false
  }
  /* far hills, one of them the lone volcano of the plain */
  {
    const mt = (x, z, r, h, c, k) => {
      const g = new THREE.ConeGeometry(r, h, 56, 14, true),
        p = g.attributes.position
      for (let i = 0; i < p.count; i++) {
        const a = Math.atan2(p.getZ(i), p.getX(i)),
          y = p.getY(i) / h + 0.5
        const s = ((1 - y) ** 0.55 * 1.0) / max(1 - y, 0.04) ** 0.0,
          w = 1 + 0.16 * noise(a * 4 + k * 9, y * 5) - 0.1 * noise(a * 13 + k, y * 3)
        const rr = r * ((1 - y) ** 1.45 * 0.92 + 0.08 * (1 - y)) * w
        p.setXYZ(i, cos(a) * rr, p.getY(i) - (y > 0.9 ? h * 0.05 * noise(a * 3, 2) : 0), sin(a) * rr)
      }
      g.computeVertexNormals()
      add(g, M({ color: c, roughness: 1 }), x, h / 2 - 3, z, 0)
    }
    mt(-105, 118, 64, 34, '#3f6a5c', 1)
    mt(-190, 60, 80, 20, '#456f62', 2)
    mt(150, 40, 90, 17, '#4a7566', 3)
    mt(118, 96, 50, 10, '#4a7566', 5)
  }

  /* rice and grass: every blade is geometry and moves with the wind */
  const tuft = (n, h, w, bend, s) => {
    const pos = [],
      col = [],
      ix = []
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.28 + s,
        l = h * (0.65 + 0.35 * hash(i, s)),
        r = 0.03 + 0.05 * hash(s, i),
        b = bend * (0.5 + hash(i * 3, s))
      const K = 3
      for (let k = 0; k <= K; k++) {
        const t = k / K,
          x = cos(a) * (r + b * t * t),
          z = sin(a) * (r + b * t * t),
          y = l * (t - 0.28 * b * t * t),
          ww = w * (1 - t ** 2.2) * 0.5 + 0.001
        pos.push(x - sin(a) * ww, y, z + cos(a) * ww, x + sin(a) * ww, y, z - cos(a) * ww)
        const v = t * t
        col.push(v, v, v, v, v, v)
        if (k < K) {
          const o = i * (K + 1) * 2 + k * 2
          ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2)
        }
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('tip', new THREE.Float32BufferAttribute(col, 3))
    g.setIndex(ix)
    g.computeVertexNormals()
    return g
  }
  W.foot = { value: V(0, 0, -99) }
  const grass = (geo, list, c0, c1, key, sway) => {
    const m = dress(new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide }), key, {
      uniforms: { uC0: { value: C(c0) }, uC1: { value: C(c1) }, uFoot: W.foot },
      vert: (s) => {
        s.vertexShader =
          'attribute vec3 tip;uniform vec3 uFoot;varying float vTip,vR;\n' +
          s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(mix(normal,vec3(0.,1.,0.),.75));').replace(
            '#include <begin_vertex>',
            `vec3 transformed=position;vec3 o=instanceMatrix[3].xyz;vTip=tip.x;vR=fract(sin(dot(o.xz,vec2(12.9,78.2)))*43758.5);
        float g=sin(o.x*.32+o.z*.22-uT*1.7)*.5+.5;float w=(g*g*.9+.25*sin(uT*3.1+o.x*2.+o.z*1.3))*${sway.toFixed(2)}*tip.x;transformed.x+=w;transformed.z+=w*.5;transformed.y-=w*w*.5;
        vec2 f=o.xz-uFoot.xz;float k=smoothstep(1.1,.2,length(f))*tip.x;transformed.xz+=normalize(f+.001)*k*.28;transformed.y*=1.-k*.4;`,
          )
      },
      frag: (s) => {
        s.fragmentShader =
          'uniform vec3 uC0,uC1;varying float vTip,vR;\n' +
          s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=mix(uC0,uC1,vTip)*(.82+.36*vR);').replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
        totalEmissiveRadiance+=uC1*vTip*pow(max(0.,dot(normalize(vAir),uSunV)),3.)*.55*uFogB;`,
          )
      },
    })
    const im = new THREE.InstancedMesh(geo, m, list.length),
      o = new THREE.Object3D()
    list.forEach(([x, y, z, s], i) => {
      o.position.set(x, y, z)
      o.rotation.y = hash(x, z) * 6.28
      o.scale.setScalar(s)
      o.updateMatrix()
      im.setMatrixAt(i, o.matrix)
    })
    im.receiveShadow = true
    im.frustumCulled = false
    scene.add(im)
    return im
  }
  {
    const rice = [],
      gr = []
    let n = 0
    while (rice.length < 8600 * q && n++ < 60000) {
      const z = mix(-12, PIER - 3, R()),
        x = pathX(z) + (R() < 0.5 ? -1 : 1) * (2.4 + R() ** 1.7 * 24)
      if (bund(x, z) < 0.8) continue
      const X = Math.round(x / 0.42) * 0.42 + (R() - 0.5) * 0.1,
        Z = Math.round(z / 0.42) * 0.42
      if (noise(Math.floor((X + 40) / 7.5) * 3.1, Math.floor(Z / 9) * 2.7) < 0.16) continue
      rice.push([X, -0.34, Z, 0.8 + R() * 0.4])
    }
    n = 0
    while (gr.length < 6200 * q && n++ < 40000) {
      const z = mix(-10, PIER - 3, R()),
        x = pathX(z) + (R() < 0.5 ? -1 : 1) * (1.15 + R() ** 2 * 20),
        d = abs(x - pathX(z))
      if (!(d < 2.3 || bund(x, z) < 0.38)) continue
      const y = H(x, z)
      if (y < -0.1) continue
      gr.push([x, y - 0.02, z, 0.55 + R() * 0.75])
    }
    W.rice = [
      grass(tuft(7, 0.78, 0.026, 0.3, 1), rice, '#3c6a24', '#a9cf4e', 'rice', 0.17),
      grass(tuft(7, 0.3, 0.02, 0.17, 2), gr, '#4d6a2c', '#a5b85a', 'grass', 0.07),
    ]
  }

  /* coconut palms */
  {
    const fr = () => {
      const p = [],
        ix = [],
        K = 22,
        L = 2.7
      const pt = (t) => V(0, 0.75 * sin(t * 2.1) - 1.5 * t * t, L * t * (1 - 0.12 * t))
      let o = 0
      for (let k = 0; k <= K; k++) {
        const t = k / K,
          a = pt(t),
          w = 0.018 * (1 - t)
        p.push(a.x - w, a.y, a.z, a.x + w, a.y, a.z)
        if (k < K) ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2)
        o += 2
      }
      for (let k = 2; k < K * 2.4; k++) {
        const t = k / (K * 2.4),
          a = pt(t),
          l = 0.78 * sin(PI * min(1, t * 0.93 + 0.1)) ** 0.7
        for (const q of [-1, 1]) {
          const b = o
          p.push(
            a.x,
            a.y,
            a.z - 0.03,
            a.x,
            a.y,
            a.z + 0.035,
            a.x + q * l * 0.55,
            a.y - 0.05 - l * 0.1,
            a.z + l * 0.3,
            a.x + q * l * 0.92,
            a.y - l * 0.5,
            a.z + l * 0.5,
          )
          ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2)
          o += 4
        }
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
      g.setIndex(ix)
      g.computeVertexNormals()
      return g
    }
    const list = [
      [-5.2, -2, 5.6],
      [4.6, 5, 6.6],
      [-6.5, 12, 7.2],
      [7.6, 17, 6],
      [-4.9, 24, 6.8],
      [5.8, 29, 7.4],
      [9.5, 31, 5.6],
      [-7.5, 33, 6.4],
      [-5, 39, 5.4],
      [6, 40, 6.2],
      [13, 10, 7],
      [-14, 20, 6],
      [-12, 3, 7],
      [15, 36, 6],
    ]
    const tm = M({ color: '#8d7a62', roughness: 1 }, 'trunk'),
      fm = dress(new THREE.MeshStandardMaterial({ color: '#5f8f35', roughness: 0.62, side: THREE.DoubleSide }), 'frond', {
        vert: (s) => {
          s.vertexShader = s.vertexShader.replace(
            '#include <begin_vertex>',
            'vec3 transformed=position;float w=sin(uT*1.3+instanceMatrix[3].x*3.+instanceMatrix[0].x*4.)*.05*position.z*position.z*.35;transformed.y+=w;transformed.x+=w*.6;',
          )
        },
        frag: (s) => {
          s.fragmentShader = s.fragmentShader.replace(
            '#include <emissivemap_fragment>',
            '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(.35,.5,.12)*pow(max(0.,dot(normalize(vAir),uSunV)),3.)*.5*uFogB;',
          )
        },
      })
    const fg = fr(),
      N = 13,
      im = new THREE.InstancedMesh(fg, fm, list.length * N),
      nut = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 10, 8), M({ color: '#7f9a3c', roughness: 0.5 }), list.length * 4),
      o = new THREE.Object3D()
    let i = 0,
      j = 0
    list.forEach(([dx, z, h], k) => {
      const x = pathX(z) + dx,
        lean = (hash(k, 1) - 0.5) * 2.2 - Math.sign(dx) * 0.7,
        lz = (hash(k, 2) - 0.5) * 1.4,
        cv = new THREE.QuadraticBezierCurve3(V(0, -0.5, 0), V(lean * 0.15, h * 0.5, lz * 0.1), V(lean, h, lz)),
        g = new THREE.TubeGeometry(cv, 22, 0.12, 8),
        p = g.attributes.position
      for (let v = 0; v < p.count; v++) {
        const r = Math.floor(v / 9),
          c = cv.getPoint(r / 22),
          s = (1.45 - (0.75 * r) / 22) * (r % 2 ? 1.1 : 0.95) * (r < 2 ? 1.5 : 1)
        p.setXYZ(v, c.x + (p.getX(v) - c.x) * s, p.getY(v), c.z + (p.getZ(v) - c.z) * s)
      }
      g.computeVertexNormals()
      add(g, tm, x, H(x, z), z)
      for (let f = 0; f < N; f++) {
        const y = f % 2
        o.position.set(x + lean, H(x, z) + h - 0.03, z + lz)
        o.rotation.set((y ? -0.55 : 0.1) + (hash(f, k) - 0.5) * 0.35, (f / N) * 6.28 * 1.0 + k, 0, 'YXZ')
        o.scale.setScalar(0.8 + 0.3 * hash(k, f))
        o.updateMatrix()
        im.setMatrixAt(i++, o.matrix)
      }
      for (let f = 0; f < 4; f++) {
        o.position.set(x + lean + cos(f * 1.6) * 0.17, H(x, z) + h - 0.18, z + lz + sin(f * 1.6) * 0.17)
        o.rotation.set(0, 0, 0)
        o.scale.setScalar(1)
        o.updateMatrix()
        nut.setMatrixAt(j++, o.matrix)
      }
    })
    im.castShadow = nut.castShadow = true
    im.frustumCulled = nut.frustumCulled = false
    scene.add(im, nut)
  }

  /* bahay kubo: bamboo, woven walls, layered nipa thatch */
  {
    const h = new THREE.Group(),
      hx = pathX(9) - 6.6,
      hz = 9
    h.position.set(hx, -0.05, hz)
    h.rotation.y = 0.95
    scene.add(h)
    const bam = M({ color: '#c9a765', roughness: 0.6 }),
      wall = M({ color: '#d7b77e', roughness: 0.9 }, 'x'),
      dark = M({ color: '#5b432c' })
    const p = (g, m, x, y, z, rx = 0, rz = 0) => {
      const o = new THREE.Mesh(g, m)
      o.position.set(x, y, z)
      o.rotation.set(rx, 0, rz)
      o.castShadow = o.receiveShadow = true
      h.add(o)
      return o
    }
    const pole = (l, r = 0.05) => new THREE.CylinderGeometry(r, r * 1.1, l, 8)
    for (const x of [-1.4, 0, 1.4]) for (const z of [-1.1, 1.1]) p(pole(3, 0.06), bam, x, 1.3, z)
    p(new THREE.BoxGeometry(3.2, 0.09, 2.6), bam, 0, 0.95, 0)
    for (const [z, w] of [[-1.08, 2.8]]) p(new THREE.BoxGeometry(w, 1.6, 0.05), wall, 0, 1.75, z)
    for (const x of [-1.38, 1.38]) p(new THREE.BoxGeometry(0.05, 1.6, 2.2), wall, x, 1.75, 0)
    p(new THREE.BoxGeometry(0.9, 1.6, 0.05), wall, -0.95, 1.75, 1.08)
    p(new THREE.BoxGeometry(0.9, 1.6, 0.05), wall, 0.95, 1.75, 1.08)
    p(new THREE.BoxGeometry(0.98, 0.05, 0.02), dark, 0, 2.5, 1.1)
    W.hutGlow = p(new THREE.PlaneGeometry(1, 1.5), new THREE.MeshBasicMaterial({ color: '#ffb45e', fog: false }), 0, 1.75, 0.4)
    for (let i = 0; i < 6; i++) p(new THREE.BoxGeometry(0.8, 0.04, 0.12), bam, 0, 0.15 + i * 0.15, 1.9 - i * 0.12)
    for (let i = -9; i < 10; i++) {
      if (abs(i) < 3) continue
      p(pole(1.55, 0.018), bam, i * 0.15, 1.75, 1.12)
    }
    const N = 1500,
      sg = new THREE.PlaneGeometry(0.12, 0.6, 1, 2)
    sg.translate(0, -0.3, 0)
    const im = new THREE.InstancedMesh(
        sg,
        dress(new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide }), 'thatch', {
          vert: (s) => {
            s.vertexShader =
              'varying float vY,vr;\n' +
              s.vertexShader.replace(
                '#include <begin_vertex>',
                '#include <begin_vertex>\nvY=-position.y/.6;vr=fract(sin(dot(instanceMatrix[3].xyz,vec3(12.9,78.2,37.7)))*43758.5);',
              )
          },
          frag: (s) => {
            s.fragmentShader =
              'varying float vY,vr;\n' +
              s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=mix(vec3(.30,.19,.09),vec3(.62,.45,.24),vr)*(.55+.6*vY);')
          },
        }),
        N,
      ),
      o = new THREE.Object3D()
    for (let i = 0; i < N; i++) {
      const row = (i % 10) / 9,
        sd = (i >> 1) % 4
      let x, z
      const w = mix(2.15, 0.75, row),
        d = mix(1.9, 0.08, row),
        y = mix(2.35, 3.95, row ** 0.92),
        t = R() * 2 - 1
      if (sd < 2) {
        x = t * w
        z = (sd ? 1 : -1) * d
      } else {
        x = (sd > 2 ? 1 : -1) * w
        z = t * d
      }
      o.position.set(x, y + R() * 0.05, z)
      o.rotation.set(-(0.78 + R() * 0.12), sd < 2 ? (sd ? 0 : PI) : sd > 2 ? PI / 2 : -PI / 2, (R() - 0.5) * 0.15, 'YXZ')
      o.scale.set(1.5, 1, 1)
      o.updateMatrix()
      im.setMatrixAt(i, o.matrix)
    }
    im.castShadow = true
    h.add(im)
  }

  /* white egrets that leave when he gets close */
  {
    const w = new THREE.BufferGeometry()
    w.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [0, 0, 0.12, 0, 0, -0.12, 0.34, 0, -0.03, 0, 0, 0.12, 0.34, 0, -0.03, 0.34, 0, 0.07, 0.34, 0, 0.07, 0.34, 0, -0.03, 0.8, 0, -0.14],
        3,
      ),
    )
    w.computeVertexNormals()
    const wm = M({ color: '#ffffff', side: THREE.DoubleSide, roughness: 0.7 })
    const bd = new THREE.CapsuleGeometry(0.075, 0.26, 4, 10)
    bd.rotateX(PI / 2)
    const nk = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([V(0, 0.02, 0.15), V(0, 0.16, 0.23), V(0, 0.27, 0.17), V(0, 0.36, 0.25)]),
        12,
        0.022,
        6,
      ),
      bk = new THREE.ConeGeometry(0.018, 0.13, 6)
    bk.rotateX(PI / 2)
    bk.translate(0, 0.36, 0.33)
    const lg = new THREE.CylinderGeometry(0.008, 0.008, 0.3, 5)
    lg.translate(0, -0.2, 0)
    const bm = M({ color: '#e9a63a' }),
      lm = M({ color: '#2b2b2b' })
    W.birds = [
      [-3.4, 13],
      [-4.6, 15.2],
      [-3, 16.6],
      [4, 22],
      [5.2, 24],
      [3.4, 26.5],
      [-5.4, 30],
    ].map(([dx, z], i) => {
      const g = new THREE.Group(),
        x = pathX(z) + dx
      for (const [a, b] of [
        [bd, wm],
        [nk, wm],
        [bk, bm],
      ]) {
        const o = new THREE.Mesh(a, b)
        o.castShadow = true
        g.add(o)
      }
      const l = new THREE.Mesh(lg, lm)
      g.add(l)
      const L = new THREE.Mesh(w, wm),
        Q = new THREE.Group(),
        L2 = new THREE.Mesh(w, wm)
      L2.scale.x = -1
      Q.add(L, L2)
      Q.position.y = 0.06
      g.add(Q)
      g.position.set(x, H(x, z) < -0.2 ? 0.02 : H(x, z) + 0.34, z)
      g.rotation.y = R() * 6
      scene.add(g)
      return { g, L, L2, l, t: -1, i, h: g.position.clone(), v: V((dx > 0 ? 0.7 : -0.7) + (R() - 0.5) * 0.5, 0.62 + R() * 0.25, 1.2) }
    })
    W.tick.push((t, dt, s) => {
      for (const b of W.birds) {
        if (b.t < 0 && abs(s - b.h.z) < 3.6 - b.i * 0.12 && s > 3) b.t = 0
        if (b.t >= 0) {
          b.t += dt
          const k = ss(0, 1.2, b.t)
          b.g.position.addScaledVector(b.v, dt * (1 + k * 3.6))
          b.g.rotation.y = Math.atan2(b.v.x, b.v.z)
          b.L.visible = b.L2.visible = true
          b.L.scale.x = 1
          const f = sin(b.t * mix(17, 9, k) + b.i) * 0.95 + 0.12
          b.L.rotation.z = f
          b.L2.rotation.z = -f
          b.l.rotation.x = 1.3 * k
          b.g.visible = b.t < 14 && !(W.cam && W.cam.position.distanceTo(b.g.position) < 3)
          if (b.t > 14 && abs(s - b.h.z) > 16) {
            b.t = -1
            b.g.position.copy(b.h)
            b.g.visible = true
          }
        } else {
          b.L.visible = b.L2.visible = false
          b.g.children[1].rotation.x = max(0, sin(t * 0.6 + b.i * 2) - 0.6) * 1.6
          continue
        }
        b.L2.scale.x = -1
      }
    })
  }

  /* jetty */
  {
    const pl = new THREE.BoxGeometry(1.9, 0.07, 0.27),
      im = new THREE.InstancedMesh(pl, M({ color: '#a98a66', roughness: 0.9 }), 26),
      o = new THREE.Object3D(),
      c = C('#fff')
    for (let i = 0; i < 26; i++) {
      const z = PIER - 3.6 + i * 0.3
      o.position.set(pathX(z) + (R() - 0.5) * 0.08, 0.0 + (R() - 0.5) * 0.015, z)
      o.rotation.set(0, (R() - 0.5) * 0.04, (R() - 0.5) * 0.015)
      o.updateMatrix()
      im.setMatrixAt(i, o.matrix)
      im.setColorAt(i, c.setHSL(0.075, 0.25, 0.62 + R() * 0.25))
    }
    im.castShadow = im.receiveShadow = true
    scene.add(im)
    const pm = M({ color: '#7d6248' })
    for (let i = 0; i < 4; i++)
      for (const q of [-1, 1]) {
        const z = PIER - 2.6 + i * 2
        add(new THREE.CylinderGeometry(0.09, 0.11, 2.6, 10), pm, pathX(z) + q * 0.95, -0.75 + (i > 2 ? 0.3 : 0.0), z)
      }
  }

  /* photographs. four hang on the line, the rest are the bridge */
  const cardG = (w, h, seg = 14) => {
    const g = new THREE.PlaneGeometry(w, h, seg, 8)
    return g
  }
  const paw = (x, px, py, k = 1) => {
    const e = (a, b, r, s, q) => {
      x.beginPath()
      x.ellipse(px + a * k, py + b * k, r * k, s * k, q, 0, 7)
      x.fill()
    }
    e(0, 34, 58, 46, 0)
    e(-74, -20, 22, 32, -0.45)
    e(-28, -62, 22, 34, -0.12)
    e(28, -62, 22, 34, 0.12)
    e(74, -20, 22, 32, 0.45)
  }
  const canvasTex = (w, h, draw) => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    draw(c.getContext('2d'))
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }
  /* a print with nothing on it yet is just a pale blue card with a paw */
  const blank = canvasTex(768, 512, (x) => {
    const g = x.createLinearGradient(0, 0, 500, 512)
    g.addColorStop(0, '#c9dcea')
    g.addColorStop(1, '#8fb4cf')
    x.fillStyle = g
    x.fillRect(0, 0, 768, 512)
    x.fillStyle = 'rgba(255,255,255,.5)'
    paw(x, 384, 262)
  })
  /* the back: handwriting that shrinks until it fits */
  const backTex = (txt, w, h) => {
    const W1 = w > h ? 960 : 700,
      H1 = Math.round((W1 * h) / w)
    return canvasTex(W1, H1, (x) => {
      x.fillStyle = '#f3f1ea'
      x.fillRect(0, 0, W1, H1)
      x.fillStyle = 'rgba(40,70,110,.055)'
      for (let k = 0; k < 1100; k++) x.fillRect(hash(k, 3) * W1, hash(7, k) * H1, 2, 2)
      if (!txt.trim()) {
        x.fillStyle = 'rgba(47,102,214,.14)'
        paw(x, W1 / 2, H1 / 2, 1.1)
        return
      }
      x.fillStyle = '#1d3f78'
      const m = W1 * 0.09
      for (let f = 66; f >= 24; f -= 3) {
        x.font = f + 'px ' + hand
        const L = []
        for (const para of txt.split('\n')) {
          let l = ''
          for (const w0 of para.split(' ')) {
            let w = w0
            while (x.measureText(w).width > W1 - 2 * m) {
              let n = w.length
              while (n > 1 && x.measureText(w.slice(0, n)).width > W1 - 2 * m) n--
              if (l) {
                L.push(l)
                l = ''
              }
              L.push(w.slice(0, n))
              w = w.slice(n)
            }
            const q = l ? l + ' ' + w : w
            if (x.measureText(q).width > W1 - 2 * m) {
              L.push(l)
              l = w
            } else l = q
          }
          L.push(l)
        }
        const lh = f * 1.24
        if (L.length * lh <= H1 - 2 * m || f < 27) {
          const y = (H1 - L.length * lh) / 2 + f * 0.86
          L.forEach((l, i) => x.fillText(l, m, y + i * lh))
          break
        }
      }
    })
  }
  const plainBack = backTex('', 3, 2)
  const frame = (w, h) => {
    const b = w * 0.04,
      cg = cardG(w, h),
      fg = cardG(w - 2 * b, h - 3.4 * b),
      bg = cardG(w * 0.998, h * 0.998)
    bg.rotateY(PI)
    return {
      w,
      h,
      geos: [cg, fg, bg],
      base: [cg, fg, bg].map((q) => q.attributes.position.array.slice()),
      off: [0, b * 0.7, 0],
      ar: (w - 2 * b) / (h - 3.4 * b),
    }
  }
  const makePrint = (i, w, h) => {
    const g = new THREE.Group(),
      paper = M({ color: '#fbfaf6', roughness: 0.55, side: THREE.DoubleSide, emissive: '#fff', emissiveIntensity: 0 }, 'paper'),
      pic = dress(
        new THREE.MeshStandardMaterial({ map: blank, roughness: 0.32, emissive: '#fff', emissiveMap: blank, emissiveIntensity: 0.1 }),
        'pic',
      ),
      back = M({ color: '#fff', roughness: 0.8, map: plainBack }, 'back')
    back.emissive = C('#fff')
    back.emissiveMap = plainBack
    back.emissiveIntensity = 0.05
    const fr = frame(w, h),
      [A, P, B] = [paper, pic, back].map((m, k) => new THREE.Mesh(fr.geos[k], m))
    B.position.z = -0.006
    A.castShadow = true
    for (const o of [A, P, B]) {
      o.receiveShadow = true
      o.userData.print = i
      g.add(o)
    }
    P.position.set(0, fr.off[1], 0.006)
    g.userData = fr
    scene.add(g)
    const pr = { g, i, pic, back, paper, hk: 0, w, h, k: 0, v: 0, dip: 0, dv: 0, tilt: 0, tv: 0, rz: 0, ar: fr.ar }
    W.prints.push(pr)
    return pr
  }
  /* cut a print to the shape of its picture. bridge prints keep their footprint: an upright photo just lies the other way round */
  W.shape = (p, ar) => {
    let w, h
    if (p.z != null) {
      const up = ar < 0.95
      w = up ? 2.5 : 3.5
      h = up ? 3.5 : 2.5
      p.rz = up ? PI / 2 : 0
    } else {
      const k = 0.92 / clamp(ar, 0.5, 2) + 0.136
      w = Math.sqrt((p.hang ? 1.65 : 3.5) / k)
      h = w * k
    }
    p.g.userData.geos.forEach((g) => g.dispose())
    const fr = frame(w, h)
    p.g.userData = fr
    p.g.children.forEach((m, k) => (m.geometry = fr.geos[k]))
    p.g.children[1].position.y = fr.off[1]
    p.w = w
    p.h = h
    p.ar = fr.ar
  }
  W.setPic = (p, t) => {
    const a = t.userData.ar || 1.5,
      b = p.ar
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    t.repeat.set(min(1, b / a), min(1, a / b))
    t.offset.set((1 - t.repeat.x) / 2, (1 - t.repeat.y) / 2)
    p.pic.map = p.pic.emissiveMap = t
  }
  W.setBack = (p, txt) => {
    if (p.back.map !== plainBack) p.back.map.dispose()
    p.back.map = p.back.emissiveMap = txt.trim() ? backTex(txt, p.w, p.h) : plainBack
  }
  W.bendPrint = (p, c, t) => {
    const { geos, base, off } = p.g.userData
    geos.forEach((g, k) => {
      const a = g.attributes.position,
        b = base[k]
      for (let i = 0; i < a.count; i++) {
        const x = (b[i * 3] / p.w) * 2,
          y = ((b[i * 3 + 1] + off[k]) / p.h) * 2
        a.array[i * 3 + 2] = b[i * 3 + 2] + c * (x * x * 0.5 + x * y * 0.35) + 0.012 * sin(x * 3 + t * 2.2 + p.i) * (1 - y) * abs(c) * 4
      }
      a.needsUpdate = true
      g.computeVertexNormals()
    })
  }
  /* the line */
  {
    const zs = [11.2, 14.2, 17.2, 20.2],
      px = (z) => pathX(z) + 2.35,
      pm = M({ color: '#c4a566', roughness: 0.55 })
    const posts = [9.4, 22]
    for (const z of posts) {
      const x = px(z)
      add(new THREE.CylinderGeometry(0.045, 0.06, 3, 8), pm, x, 1.3, z).rotation.z = 0.05
    }
    const f = (z) => {
      const t = (z - 9.4) / 12.6
      return V(mix(px(9.4), px(22), t), 2.72 - 1.35 * t * (1 - t), z)
    }
    const cv = new THREE.CatmullRomCurve3(Array.from({ length: 14 }, (_, i) => f(9.4 + (i / 13) * 12.6)))
    add(new THREE.TubeGeometry(cv, 60, 0.009, 5), M({ color: '#efe8d8' }))
    const pg = new THREE.BoxGeometry(0.035, 0.12, 0.05),
      gm = M({ color: '#d8a35c' })
    zs.forEach((z, i) => {
      const p = makePrint(i, 1.5, 1.12)
      p.hang = f(z)
      p.g.rotation.order = 'YXZ'
      p.home = { p: p.hang, ry: -PI / 2 - 0.15 }
      for (const d of [-0.5, 0.5]) {
        const c = f(z + d)
        add(pg, gm, c.x, c.y - 0.03, c.z)
      }
    })
    W.tick.push((t, dt, s, v) => {
      for (const p of W.prints) {
        if (!p.hang || p.held) continue
        const d = s - p.hang.z
        p.tv += (-p.tilt * 26 - p.tv * 1.7 + exp(-d * d * 0.8) * v * 5 + sin(t * 1.3 + p.i * 1.7) * 1.1) * dt
        p.tilt += p.tv * dt
        p.g.position.set(p.hang.x, p.hang.y - p.h * 0.5 * cos(p.tilt), p.hang.z)
        p.g.position.x += sin(p.tilt) * p.h * 0.5
        p.g.rotation.set(p.tilt * 0.9, -PI / 2, 0)
        W.bendPrint(p, 0.1 + p.tilt * 0.22, t)
      }
    })
  }
  /* the bridge */
  const N = (W.bridge = 15),
    B0 = PIER + 4.95,
    GAP = (LAND - B0) / N
  W.bridgeZ = (i) => B0 + GAP * (i + 0.5)
  for (let i = 0; i < N; i++) {
    const p = makePrint(4 + i, 3.5, 2.5)
    p.z = W.bridgeZ(i)
    p.x = pathX(p.z)
    p.g.rotation.order = 'YXZ'
    p.side = i % 2 ? 1 : -1
  }
  W.ripples = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -99, 0))
  let ri = 0
  W.ripple = (x, z, a = 1) => {
    W.ripples[ri++ % 8].set(x, z, air.uT.value, a)
  }
  W.tick.push((t, dt, s, v, far) => {
    for (const p of W.prints) {
      if (p.z == null || p.held) continue
      const up = s > p.z - 8.2 ? 1 : 0
      if (up && !p.up) {
        p.up = 1
        W.onRise?.(p)
        W.ripple(p.x, p.z, 1.4)
      }
      if (!up && s < p.z - 12) p.up = 0
      const T = p.up ? 1 : 0
      p.v += ((T - p.k) * 17 - p.v * 4.6) * dt
      p.k += p.v * dt
      const on = abs(s - p.z) < GAP * 0.5 && !far
      if (on && !p.on) {
        p.dv -= 0.85
        W.ripple(p.x, s, 1)
      }
      p.on = on
      p.dv += (-(p.dip + (on ? 0.05 : 0)) * 60 - p.dv * 5) * dt
      p.dip += p.dv * dt
      const k = p.k,
        w = sin(t * 1.15 + p.i * 1.3) * 0.022
      p.g.visible = k > 0.01
      p.lift = w + p.dip
      p.g.position.set(p.x + p.side * (1 - k) * 1.6, mix(-1.7, -0.075, k) + sin(clamp(k) * PI) * 1.15 + w + p.dip, p.z)
      p.g.rotation.set(
        -PI / 2 + (1 - k) * 2.4 + sin(t * 0.9 + p.i) * 0.012,
        PI,
        (1 - k) * p.side * 1.5 + sin(t * 0.8 + p.i * 2) * 0.012 + (((p.i * 7) % 5) - 2) * 0.012 + p.rz,
      )
      W.bendPrint(p, 0.05 + (1 - k) * 0.9, t)
    }
  })
  /* with more photos than the bridge can hold, the rest float up beside it */
  W.addFloat = (z, side) => {
    const p = makePrint(W.prints.length, 2.3, 1.52)
    p.float = { x: pathX(z) + side * (3.7 + hash(z, side) * 1.5), z, yaw: side * (0.25 + hash(side, z) * 0.5) }
    p.g.visible = false
    return p
  }
  W.tick.push((t, dt, s) => {
    for (const p of W.prints) {
      const f = p.float
      if (!f) continue
      const up = s > f.z - 12 && s < LAND + 6 ? 1 : 0
      if (up && !p.up) W.ripple(f.x, f.z, 0.8)
      p.up = up
      p.k = damp(p.k, up, 1.3, dt)
      const k = p.k
      p.g.visible = k > 0.01
      p.g.position.set(f.x + sin(t * 0.3 + p.i) * 0.08, mix(-1.5, -0.12, k) + sin(t * 1.05 + p.i * 1.7) * 0.03, f.z)
      p.g.rotation.set(
        -PI / 2 + sin(t * 0.8 + p.i) * 0.03 + (1 - k) * 0.5,
        sin(t * 0.7 + p.i * 2) * 0.03,
        PI + f.yaw + sin(t * 0.23 + p.i) * 0.06,
        'YXZ',
      )
      W.bendPrint(p, 0.05, t)
    }
  })
  W.floor = (s) => {
    if (s > B0 && s < LAND) {
      const i = clamp(Math.floor((s - B0) / GAP), 0, N - 1),
        p = W.prints[4 + i],
        f = ((s - B0) / GAP) % 1
      return -0.06 + (p.lift || 0) * min(1, p.k)
    }
    if (s >= LAND) return 0.0
    if (s > PIER - 3.7) return 0.035
    return W.height(pathX(s), s) * 0.4 + 0.005
  }

  /* harbour: stone promenade, lamps, festoon lights */
  {
    const g = new THREE.BoxGeometry(17, 1.6, 40, 14, 2, 34)
    W.uLit = { value: 0 }
    const st = dress(new THREE.MeshStandardMaterial({ color: '#b9b4aa', roughness: 0.6 }), 'stone', {
      uniforms: { uLit: W.uLit },
      vert: (s) => {
        s.vertexShader =
          'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;')
      },
      frag: (s) => {
        s.fragmentShader =
          'uniform float uLit;varying vec3 vW;float hx(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}\n' +
          s.fragmentShader
            .replace(
              '#include <color_fragment>',
              `{vec2 p=vW.xz/vec2(1.5,.75);p.x+=mod(floor(p.y),2.)*.5;vec2 f=abs(fract(p)-.5);vec2 aa=fwidth(p);float j=smoothstep(.5-.012-aa.x,.5-.004,f.x)+smoothstep(.5-.024-aa.y,.5-.008,f.y);diffuseColor.rgb*=(.8+.3*hx(floor(p)))*(1.-.5*clamp(j,0.,1.));}`,
            )
            .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.34,.75,hx(floor(vW.xz/vec2(1.5,.75))));')
            .replace(
              '#include <emissivemap_fragment>',
              `{float l=0.;for(int i=0;i<5;i++)for(int k=0;k<2;k++){vec2 q=vW.xz-vec2(float(k)*13.2-6.6,LANDZ+float(i)*6.2);l+=1./(1.+dot(q,q)*.16);}for(int i=0;i<4;i++){vec2 q=(vW.xz-vec2(0.,LANDZ+3.1+float(i)*6.2))/vec2(1.6,1.);l+=.55*exp(-dot(q,q)*.05);}totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.56,.24)*l*uLit*.17;}`.replace(
                /LANDZ/g,
                (LAND + 2).toFixed(1),
              ),
            )
      },
    })
    add(g, st, 0, -0.8, LAND + 20)
    const met = M({ color: '#20262c', roughness: 0.4, metalness: 0.6 }),
      bulb = (W.bulbMat = new THREE.MeshBasicMaterial({ color: '#fff' }))
    const pts = []
    for (let i = 0; i < 5; i++)
      for (const q of [-1, 1]) {
        const x = q * 6.6,
          z = LAND + 2 + i * 6.2
        add(new THREE.CylinderGeometry(0.045, 0.08, 4.1, 10), met, x, 2.05, z)
        const b = add(new THREE.SphereGeometry(0.17, 16, 12), bulb, x, 4.25, z, 0)
        b.receiveShadow = false
        W.lampPos.push(b.position)
      }
    for (let i = 0; i < 4; i++) {
      const a = V(-6.6, 4.0, LAND + 2 + i * 6.2),
        b = V(6.6, 4.0, LAND + 8.2 + i * 6.2)
      for (const [p, r] of [
        [a, b],
        [V(6.6, 4.0, a.z), V(-6.6, 4.0, b.z)],
      ]) {
        const n = 26,
          cp = []
        for (let k = 0; k <= n; k++) {
          const t = k / n,
            o = p.clone().lerp(r, t)
          o.y -= 1.0 * 4 * t * (1 - t) * 0.75
          cp.push(o)
          if (k && k < n) pts.push(o.clone().add(V(0, -0.07, 0)))
        }
        add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cp), 40, 0.008, 4), met, 0, 0, 0, 0)
      }
    }
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 8, 6), bulb, pts.length),
      o = new THREE.Object3D()
    pts.forEach((p, i) => {
      o.position.copy(p)
      o.updateMatrix()
      im.setMatrixAt(i, o.matrix)
    })
    im.frustumCulled = false
    scene.add(im)
    W.bulbs = pts
    for (const q of [-1, 1])
      for (let i = 0; i < 26; i++) {
        const x = q * 8.2,
          z = LAND + 0.8 + i * 1.5
        add(new THREE.CylinderGeometry(0.018, 0.018, 1, 6), met, x, 0.5, z)
        if (i < 25)
          for (const y of [1, 0.62, 0.3])
            add(new THREE.CylinderGeometry(y == 1 ? 0.03 : 0.011, y == 1 ? 0.03 : 0.011, 1.5, 6), met, x, y, z + 0.75, 0).rotation.x = PI / 2
      }
    const tb = new THREE.Group()
    tb.position.set(0, 0, LEN - 1.2)
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.045, 40), M({ color: '#f2efe8', roughness: 0.35 })),
      lg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.74, 12), met),
      ft = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.03, 30), met)
    top.position.y = 0.76
    lg.position.y = 0.38
    for (const o of [top, lg, ft]) {
      o.castShadow = o.receiveShadow = true
      tb.add(o)
    }
    scene.add(tb)
    W.table = tb
  }
  /* the cake */
  {
    const g = (W.cake = new THREE.Group())
    g.position.set(0, 0.785, LEN - 1.2)
    scene.add(g)
    const ic = dress(new THREE.MeshPhysicalMaterial({ color: '#fbfaf5', roughness: 0.5, sheen: 0.4, clearcoat: 0.15 }), 'cream'),
      bl = dress(new THREE.MeshPhysicalMaterial({ color: '#2f6fe0', roughness: 0.35, clearcoat: 0.5 }), 'glaze')
    const pr = (r, h) => {
      const p = [V(0, 0, 0)]
      const q = [new THREE.Vector2(0, 0), new THREE.Vector2(r, 0)]
      for (let i = 0; i <= 8; i++) {
        const a = ((i / 8) * PI) / 2
        q.push(new THREE.Vector2(r - 0.03 + 0.03 * cos(a), h - 0.03 + 0.03 * sin(a)))
      }
      q.push(new THREE.Vector2(0, h))
      return new THREE.LatheGeometry(q, 56)
    }
    const m = (a, b, y) => {
      const o = new THREE.Mesh(a, b)
      o.position.y = y
      o.castShadow = o.receiveShadow = true
      g.add(o)
      return o
    }
    m(new THREE.CylinderGeometry(0.33, 0.3, 0.02, 48), M({ color: '#dfe6ee', roughness: 0.2, metalness: 0.5 }), 0)
    m(pr(0.27, 0.17), ic, 0.01)
    m(pr(0.18, 0.13), ic, 0.18)
    const drip = (r, y) => {
      const s = new THREE.Shape(),
        n = 84
      for (let i = 0; i <= n; i++) {
        const a = i / n
        s.lineTo ? 0 : 0
      }
      const p = [],
        ix = []
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * 2 * PI,
          l = 0.028 + 0.05 * (0.5 + 0.5 * sin(a * 11 + sin(a * 4) * 1.3)) ** 2.4 * (0.6 + 0.6 * hash(Math.round((a * 11) / 6.28), 2))
        for (let k = 0; k <= 8; k++) {
          const t = k / 8,
            q = t < 0.45 ? r * (t / 0.45) : r + 0.009 * sin(min(1, (t - 0.45) / 0.55) * PI) ** 0.5,
            yy = t < 0.45 ? 0.008 : 0.008 - l * ((t - 0.45) / 0.55)
          p.push(cos(a) * q, yy, sin(a) * q)
          if (i < n && k < 8) {
            const o = i * 9 + k
            ix.push(o, o + 1, o + 9, o + 1, o + 10, o + 9)
          }
        }
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
      g.setIndex(ix)
      g.computeVertexNormals()
      const o = m(g, bl, y)
      o.material.side = THREE.DoubleSide
      return o
    }
    drip(0.268, 0.18)
    drip(0.178, 0.31)
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * 6.28,
        o = m(new THREE.SphereGeometry(0.022, 12, 8), ic, 0.03)
      o.position.x = cos(a) * 0.275
      o.position.z = sin(a) * 0.275
      o.scale.y = 0.8
    }
    for (const [a, b, r] of [
      [0, -0.006, 0.021],
      [-0.034, 0.014, 0.0105],
      [-0.013, 0.031, 0.0115],
      [0.013, 0.031, 0.0115],
      [0.034, 0.014, 0.0105],
    ]) {
      const o = m(new THREE.SphereGeometry(r, 14, 10), bl, 0.245 + b)
      o.position.z = -0.176
      o.position.x = a * 0.9
      o.scale.z = 0.35
    }
    const fm = (u) =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uT: air.uT, ...u },
        vertexShader:
          'varying vec2 u;uniform float uT,uS,uB;void main(){u=uv;vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);vec2 p=position.xy;p.y+=.42;float k=p.y;p.x+=(sin(uT*9.+uS)*.07+sin(uT*23.+uS*2.)*.03+uB*.8)*k*k;p.y*=1.-uB*.35;c.xy+=p*vec2(.085,.125);gl_Position=projectionMatrix*c;}',
        fragmentShader: `varying vec2 u;uniform float uA;void main(){vec2 p=(u-vec2(.5,.12))*vec2(2.,1.15);float w=.34*sqrt(max(0.,1.-p.y))*smoothstep(-.12,.22,p.y);float b=smoothstep(w,w*.3,abs(p.x))*step(p.y,1.);vec3 c=mix(vec3(1.,.42,.08),vec3(1.,.86,.5),smoothstep(w,0.,abs(p.x)));c=mix(vec3(.15,.35,1.),c,smoothstep(-.05,.25,p.y));gl_FragColor=vec4(c*3.4*b*uA,b*uA);}`,
      })
    W.candles = [-2, -1, 0, 1, 2].map((i) => {
      const a = i * 0.62 + PI,
        x = sin(a) * 0.1,
        z = cos(a) * 0.1,
        st = m(new THREE.CylinderGeometry(0.0085, 0.0085, 0.13, 10), M({ color: i % 2 ? '#8fd0ff' : '#ffffff', roughness: 0.4 }), 0.375)
      st.position.x = x
      st.position.z = z
      const u = { uA: { value: 0 }, uB: { value: 0 }, uS: { value: i * 7 } },
        f = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), fm(u))
      f.position.set(x, 0.455, z)
      f.frustumCulled = false
      f.renderOrder = 5
      g.add(f)
      const hit = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ visible: false }))
      hit.position.copy(f.position)
      g.add(hit)
      return { u, f, hit, lit: false, a: 0, life: 1 }
    })
    const L = (W.candleLight = new THREE.PointLight('#ffa552', 0, 5, 1.8))
    L.position.set(0, 1.5, LEN - 1.2)
    scene.add(L)
  }

  /* skyline across the water */
  {
    const box = new THREE.BoxGeometry(1, 1, 1)
    box.translate(0, 0.5, 0)
    const mat = dress(new THREE.MeshStandardMaterial({ roughness: 0.5 }), 'city', {
      uniforms: { uNight: (W.uNight = { value: 0 }) },
      vert: (s) => {
        s.vertexShader =
          'varying vec3 vP,vN2;varying float vS;\n' +
          s.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\n{vec3 sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vP=position*sc;vN2=normal;vS=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9,78.2)))*43758.5);}',
          )
      },
      frag: (s) => {
        s.fragmentShader =
          'uniform float uNight;varying vec3 vP,vN2;varying float vS;float hx(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}\n' +
          s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=mix(vec3(.30,.38,.46),vec3(.52,.5,.48),vS);').replace(
            '#include <emissivemap_fragment>',
            `{vec2 w=vec2(abs(vN2.x)>.5?vP.z:vP.x,vP.y)/vec2(.8+vS*.5,1.0);vec2 id=floor(w),f=fract(w);float r=hx(id+vS*91.);float on=step(.52+.2*sin(vS*40.),r);float m=smoothstep(.12,.2,f.x)*smoothstep(.88,.8,f.x)*smoothstep(.25,.33,f.y)*smoothstep(.85,.77,f.y)*step(abs(vN2.y),.5);
      vec3 c=mix(vec3(1.,.62,.28),vec3(.72,.9,1.),step(.62,hx(id*1.7+vS*3.)));totalEmissiveRadiance+=c*m*on*(.5+r)*uNight*1.5;totalEmissiveRadiance+=c*.05*uNight*exp(-vP.y*.12);}`,
          )
      },
    })
    const b = []
    for (let i = 0; i < 270; i++) {
      const a = mix(-2.15, 2.15, (i + R()) / 270),
        d = 62 + R() * 46,
        x = sin(a) * d,
        z = LEN + cos(a) * d * 0.9,
        c = 1 - abs(a + 0.32) * 0.75,
        h = 6 + R() ** 2.2 * 27 * max(0.3, c)
      if (abs(a - 0.42) < 0.15 && d < 96) continue
      b.push([x, z, 3 + R() * 4.5, h, 3 + R() * 4.5, R() * 0.6])
    }
    for (let i = 0; i < 84; i++) {
      const a = mix(-2.2, 2.2, i / 83),
        d = 59 + R() * 3
      b.push([sin(a) * d, LEN + cos(a) * d * 0.9, 4.6, 3.2 + R() * 1.6, 6, a])
    }
    const mz = LEN + 60,
      mx = 27
    for (const k of [-1, 0, 1]) {
      b.push([mx + k * 8.4, mz, 4.2, 25, 3.2, 0])
      b.push([mx + k * 8.4, mz + 2, 4.2, 23.6, 3.6, 0])
    }
    const im = new THREE.InstancedMesh(box, mat, b.length),
      o = new THREE.Object3D()
    b.forEach(([x, z, w, h, d, r], i) => {
      o.position.set(x, -2, z)
      o.rotation.y = r
      o.scale.set(w, h, d)
      o.updateMatrix()
      im.setMatrixAt(i, o.matrix)
    })
    im.frustumCulled = false
    scene.add(im)
    const dk = new THREE.Shape()
    dk.moveTo(-15, 0)
    dk.quadraticCurveTo(0, -1.2, 15.5, 0.3)
    dk.quadraticCurveTo(17.8, 0.9, 18.4, 1.9)
    dk.lineTo(-14.5, 1.3)
    dk.quadraticCurveTo(-15.6, 0.8, -15, 0)
    const e = new THREE.ExtrudeGeometry(dk, {
      depth: 4.6,
      bevelEnabled: true,
      bevelSize: 0.3,
      bevelThickness: 0.4,
      bevelSegments: 3,
      curveSegments: 20,
    })
    const ob = add(e, (W.deckMat = M({ color: '#9fb2c0', emissive: '#ffd9a0', emissiveIntensity: 0 })), mx, 23.6, mz - 1.8, 0)
    const n = 170,
      p = new Float32Array(n * 3),
      cl = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const a = mix(-2.1, 2.1, R()),
        d = 57 + R() * 12
      p.set([sin(a) * d, -0.6 + R() * 2.4, LEN + cos(a) * d * 0.9], i * 3)
      const c = C(['#ffb56b', '#ffdca8', '#ff7a5c', '#9fdcff', '#ffffff'][(R() * 5) | 0])
      cl.set([c.r, c.g, c.b], i * 3)
    }
    W.glowPts = glow(p, cl, 1.25)
  }
  function glow(p, c, size) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    g.setAttribute('color', new THREE.BufferAttribute(c, 3))
    const u = { uA: { value: 0 }, uPx: W.uPx || (W.uPx = { value: 900 }), uS: { value: size }, uBend: air.uBend }
    const o = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms: u,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader:
          'attribute vec3 color;uniform float uPx,uS,uBend;varying vec3 c;void main(){c=color;vec4 m=modelViewMatrix*vec4(position,1.);vec3 up=viewMatrix[1].xyz;float h=dot(m.xyz,up);m.xyz-=up*uBend*(dot(m.xyz,m.xyz)-h*h);gl_Position=projectionMatrix*m;gl_PointSize=min(uPx*uS/max(.4,-m.z),uPx*.16);}',
        fragmentShader:
          'varying vec3 c;uniform float uA;void main(){float r=length(gl_PointCoord-.5)*2.;float a=exp(-r*r*5.)*.5+smoothstep(.22,.05,r);a*=smoothstep(1.,.6,r);gl_FragColor=vec4(c*a*uA,1.);}',
      }),
    )
    o.frustumCulled = false
    scene.add(o)
    o.u = u
    return o
  }
  {
    const l = W.lampPos,
      p = new Float32Array(l.length * 3),
      c = new Float32Array(l.length * 3).fill(1)
    l.forEach((v, i) => {
      p.set([v.x, v.y, v.z], i * 3)
      c.set([1, 0.72, 0.4], i * 3)
    })
    W.lampGlow = glow(p, c, 2.4)
    const b = W.bulbs,
      p2 = new Float32Array(b.length * 3),
      c2 = new Float32Array(b.length * 3)
    b.forEach((v, i) => {
      p2.set([v.x, v.y, v.z], i * 3)
      c2.set([1, 0.7, 0.36], i * 3)
    })
    W.bulbGlow = glow(p2, c2, 0.42)
  }
  /* fireflies before dawn */
  {
    const n = 46,
      p = new Float32Array(n * 3),
      c = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      p.set([(R() - 0.5) * 13, 0.25 + R() * 2.2, -5 + R() * 12], i * 3)
      c.set([0.75, 1, 0.45], i * 3)
    }
    const base = p.slice(),
      g = (W.flies = glow(p, c, 0.32))
    W.tick.push((t) => {
      if (g.u.uA.value < 0.01) {
        g.visible = false
        return
      }
      g.visible = true
      const a = g.geometry.attributes.position
      for (let i = 0; i < n; i++) {
        a.array[i * 3] = base[i * 3] + sin(t * 0.4 + i) * 0.6
        a.array[i * 3 + 1] = base[i * 3 + 1] + sin(t * 0.7 + i * 2.3) * 0.3
        a.array[i * 3 + 2] = base[i * 3 + 2] + cos(t * 0.33 + i * 1.7) * 0.6
      }
      a.needsUpdate = true
    })
  }
  /* heartbeat constellation: stars joined by a line that draws itself */
  {
    const K = ECG,
      seg = [],
      D = 150,
      q = ([x, y]) => V(x * 60, 70 + y * 32, LEN + D)
    const p = []
    for (let i = 0; i < K.length - 1; i++) {
      const a = q(K[i]),
        b = q(K[i + 1])
      for (let k = 0; k < 14; k++) {
        p.push(a.clone().lerp(b, k / 14))
      }
    }
    const P = new Float32Array(p.length * 6),
      S = new Float32Array(p.length * 2),
      E = new Float32Array(p.length * 2),
      ix = []
    p.forEach((v, i) => {
      const n = p[min(i + 1, p.length - 1)]
          .clone()
          .sub(p[max(i - 1, 0)])
          .normalize(),
        o = V(-n.y, n.x, 0)
      for (const e of [-1, 1]) {
        const j = i * 2 + (e > 0)
        P.set([v.x + o.x * e * 0.9, v.y + o.y * e * 0.9, v.z], j * 3)
        S[j] = i / p.length
        E[j] = e
      }
      if (i < p.length - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(P, 3))
    g.setAttribute('s', new THREE.BufferAttribute(S, 1))
    g.setAttribute('e', new THREE.BufferAttribute(E, 1))
    g.setIndex(ix)
    const u = (W.beat = { uP: { value: 0 }, uA: { value: 0 }, uT: air.uT })
    const o = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
        uniforms: u,
        vertexShader: 'attribute float s,e;varying float S,E;void main(){S=s;E=e;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:
          'varying float S,E;uniform float uP,uA,uT;void main(){float a=exp(-E*E*30.)+exp(-E*E*4.)*.25;float on=smoothstep(uP,uP-.03,S);float hd=exp(-pow((S-uP)*40.,2.));float b=fract(uT*.55);float pu=exp(-pow((S-b*1.2)*14.,2.));gl_FragColor=vec4(vec3(.55,.85,1.)*a*uA*(on*(.55+pu*2.4)+hd*3.*step(uP,.99)),1.);}',
      }),
    )
    o.frustumCulled = false
    scene.add(o)
    const st = K.map(q),
      sp = new Float32Array(st.length * 3),
      sc = new Float32Array(st.length * 3).fill(1)
    st.forEach((v, i) => sp.set([v.x, v.y, v.z], i * 3))
    W.beatStars = glow(sp, sc, 3.4)
    W.beatStars.u.uBend = { value: 0 }
    W.beatStars.material.uniforms.uBend = W.beatStars.u.uBend
    W.beatMesh = o
  }

  /* water: one plane for paddies, sea and bay, with a true mirror image in it */
  const wu = (W.water = {
    ...sky,
    uT: air.uT,
    uMir: { value: null },
    uTM: { value: new THREE.Matrix4() },
    uBend: air.uBend,
    uRip: { value: W.ripples },
    uNight: W.uNight,
    uFogA: air.uFogA,
    uFogB: air.uFogB,
    uFogNear: air.uFogNear,
    uFogFar: air.uFogFar,
    uCam: { value: V() },
  })
  const wg = new THREE.PlaneGeometry(1, 1, 110, 110)
  {
    const p = wg.attributes.position
    for (let i = 0; i < p.count; i++) {
      const f = (u) => Math.sign(u) * (abs(u) ** 2.6 * 300 + abs(u) * 16)
      p.setXYZ(i, f(p.getX(i) * 2), 0, -f(p.getY(i) * 2))
    }
  }
  const water = (W.waterMesh = new THREE.Mesh(
    wg,
    new THREE.ShaderMaterial({
      uniforms: wu,
      vertexShader:
        'uniform mat4 uTM;uniform float uBend;uniform vec3 uCam;varying vec3 w;varying vec4 m;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;vec2 d=p.xz-uCam.xz;p.y-=uBend*dot(d,d);m=uTM*p;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader:
        SKYFN +
        `uniform sampler2D uMir;uniform vec4 uRip[8];uniform float uT,uNight,uFogNear,uFogFar;uniform vec3 uFogA,uFogB,uCam;varying vec3 w;varying vec4 m;
     vec2 wave(vec2 p){vec2 n=vec2(0.);float a=.5;for(int i=0;i<4;i++){float s=float(i);vec2 d=vec2(cos(s*2.1+.6),sin(s*2.1+.6));float ph=dot(p,d)*(1.1+s*1.25)+uT*(.75+s*.32)+vn(p*(.6+s*.5)+s*7.+uT*.12)*3.4;n+=d*cos(ph)*a;a*=.66;}return n;}
     void main(){float dist=length(uCam-w);float sea=smoothstep(${(PIER - 2).toFixed(1)},${(PIER + 10).toFixed(1)},w.z);vec2 n=wave(w.xz)*mix(.012,.042,sea);n+=(vec2(vn(w.xz*5.+uT*.7),vn(w.xz*5.+9.-uT*.6))-.5)*mix(.012,.05,sea)*smoothstep(40.,5.,dist);float bio=0.;
      for(int i=0;i<8;i++){vec4 r=uRip[i];float a=uT-r.z;if(a<0.||a>5.)continue;vec2 d=w.xz-r.xy;float l=length(d)+1e-4,q=l-a*1.25-.9;float e=exp(-q*q*7.)*exp(-a*.95)*r.w;n+=d/l*sin(q*9.)*e*.16;bio+=e*(.5+.5*vn(w.xz*9.))+exp(-l*l*.35)*exp(-a*1.1)*vn(w.xz*14.+uT)*.5*r.w;}
      vec3 v=normalize(uCam-w),N=normalize(vec3(-n.x*2.2,1.,-n.y*2.2));float f=.03+.97*pow(1.-max(dot(v,N),0.),5.);f=mix(f,1.,.12);
      vec2 uv=m.xy/m.w+n*vec2(1.,1.6)*clamp(9./dist,.12,1.);vec3 refl=texture2D(uMir,uv).rgb;
      vec3 deep=mix(vec3(.10,.085,.045),mix(vec3(.012,.12,.17),vec3(.0,.2,.24),.4),sea)*(.1+.9*uDay)+uZen*.03;deep+=vec3(.0,.13,.11)*uDay*sea*exp(-dist*.05)*(.55+n.x*5.);
      vec3 c=mix(deep,refl,f*mix(.8,1.,uNight));vec3 h=normalize(v+uSun);vec3 G=normalize(vec3(-n.x*6.,1.,-n.y*6.));c+=uGlow*pow(max(dot(G,h),0.),420.)*4.5*step(.0,uSun.y);
      c+=vec3(.05,.42,1.)*bio*uNight*1.5*sea;                                                    // the sea lights up blue where he steps
      float ff=1.-exp(-pow(max(0.,dist-uFogNear)/uFogFar,1.35)*2.2);float g=pow(max(0.,dot(-v,uSun)),5.);c=mix(c,mix(uFogA,uFogB,g),ff*.8);gl_FragColor=vec4(c,1.);}`,
    }),
  ))
  water.position.y = WATER
  water.frustumCulled = false
  scene.add(water)
  return W
}
