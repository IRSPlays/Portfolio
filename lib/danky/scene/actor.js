// Danky and Cypher: loading, fur, eyes, poses, and everything that wobbles.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export const { sin, cos, abs, min, max, PI, exp, hypot } = Math
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
  mix = (a, b, t) => a + (b - a) * t
export const ss = (a, b, x) => {
  x = clamp((x - a) / (b - a))
  return x * x * (3 - 2 * x)
}
export const damp = (a, b, k, dt) => mix(a, b, 1 - exp(-k * dt))
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  Q = () => new THREE.Quaternion()

/* ---- shared shader pieces ------------------------------------------------ */
// Every material in the world goes through dress(): it adds the planet's curve and air.
export const air = {
  uBend: { value: 0.0016 },
  uFogNear: { value: 18 },
  uFogFar: { value: 150 },
  uFogA: { value: new THREE.Color('#dfe7ef') },
  uFogB: { value: new THREE.Color('#ffd9a8') },
  uSunV: { value: V(0, 0, -1) },
  uT: { value: 0 },
  uWind: { value: 1 },
}
const chain = (m, f) => {
  const o = m.onBeforeCompile
  m.onBeforeCompile = (s, r) => {
    o?.call(m, s, r)
    f(s, r)
  }
}
export function dress(m, key = '', { vert, frag, uniforms, bend = true, fog = true } = {}) {
  chain(m, (s) => {
    Object.assign(s.uniforms, air, uniforms)
    s.vertexShader =
      'uniform float uBend,uT,uWind;varying vec3 vAir;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
      vAir=mvPosition.xyz;${bend ? 'vec3 upV=viewMatrix[1].xyz;float hV=dot(mvPosition.xyz,upV);mvPosition.xyz-=upV*uBend*(dot(mvPosition.xyz,mvPosition.xyz)-hV*hV);gl_Position=projectionMatrix*mvPosition;' : ''}`,
      )
    s.fragmentShader = 'uniform float uFogNear,uFogFar,uT;uniform vec3 uFogA,uFogB,uSunV;varying vec3 vAir;\n' + s.fragmentShader
    if (fog)
      s.fragmentShader = s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
      {float d=length(vAir),f=1.-exp(-pow(max(0.,d-uFogNear)/uFogFar,1.35)*2.2);float g=pow(max(0.,dot(normalize(vAir),uSunV)),5.);gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(uFogA,uFogB,g),f);}`,
      )
    vert?.(s)
    frag?.(s)
  })
  const k = m.customProgramCacheKey?.bind(m)
  m.customProgramCacheKey = () => 'air' + key
  return m
}

/* ---- loading ------------------------------------------------------------- */
const loader = new GLTFLoader(),
  tl = new THREE.TextureLoader()
const tex = (u, srgb) =>
  tl.loadAsync(u).then((t) => {
    t.flipY = false
    t.anisotropy = 8
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    return t
  })

export async function loadActor(files, o) {
  const [g, col, orm] = await Promise.all([loader.loadAsync(files.glb), tex(files.col, true), tex(files.orm)])
  return new Actor(g, col, orm, o)
}

const FUR = (strand) => `
  float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}`

class Actor {
  constructor(
    g,
    col,
    orm,
    { scale = 1, shells = 12, furLen = 0.011, density = 380, eyes = null, lid = '#2f66d6', springs = [], only = null, cyEye = false },
  ) {
    this.only = only
    this.eu = { uLook: { value: new THREE.Vector2() }, uLid: { value: 0 }, uHappy: { value: 0 }, uWide: { value: 0 }, uSpark: { value: 0 } }
    this.root = new THREE.Group()
    this.body = g.scene
    this.body.scale.setScalar(scale)
    this.root.add(this.body)
    this.scale = scale
    this.drag = { value: V(0, -0.35, 0) }
    this.meshes = []
    let main
    g.scene.traverse((m) => {
      if (m.isSkinnedMesh) {
        m.castShadow = m.receiveShadow = true
        m.frustumCulled = false
        this.meshes.push(m)
        if (m.material.name === 'body' || m.material.name === 'Cipher') main = m
      }
    })
    this.main = main
    const base = dress(
      new THREE.MeshStandardMaterial({ map: col, aoMap: orm, roughnessMap: orm, roughness: 1, aoMapIntensity: 1.1, side: THREE.DoubleSide }),
      'skin' + !!cyEye,
      {
        frag: (s) => {
          s.fragmentShader = s.fragmentShader.replace(
            '#include <map_fragment>',
            `#include <map_fragment>
        diffuseColor.rgb*=mix(1.,.62,texture2D(roughnessMap,vMapUv).b);
        ${
          cyEye
            ? `{vec2 p=(vR3.xy-vec2(.0665,1.594))/vec2(.0275,.0185);if(vR3.z>.05&&max(abs(p.x),abs(p.y))<1.7&&min(texture2D(map,vMapUv).r,texture2D(map,vMapUv).g)>.45){   // his one visible, unimpressed eye
          vec3 c=mix(vec3(.80,.95,.93),vec3(.97,1.,.99),smoothstep(1.,-.6,p.y));vec2 q=p-uLook*vec2(.5,.35)-vec2(-.1,-.05);float a=length(q/vec2(.55,.98));c=mix(c,vec3(.03,.32,.36),smoothstep(1.05,.93,a));c=mix(c,vec3(.0,.03,.05),smoothstep(.62,.5,a));c=mix(c,vec3(1.3),smoothstep(.2,.14,length(q-vec2(-.17,.38))));
          float up=mix(.42,-1.,max(uLid,0.))+uWide*.7;c=mix(c,vec3(.0,.02,.03),smoothstep(up-.3,up-.2,p.y));c=mix(c,vec3(.17,.62,.36),smoothstep(up-.02,up+.1,p.y));
          float arc=.25-.5*p.x*p.x;c=mix(c,mix(vec3(.17,.62,.36),vec3(.0,.02,.03),smoothstep(.22,.14,abs(p.y-arc)/sqrt(1.+p.x*p.x))),step(.5,uHappy));diffuseColor.rgb=c;}}`
            : ''
        }`,
          )
          if (cyEye) s.fragmentShader = 'varying vec3 vR3;uniform vec2 uLook;uniform float uLid,uHappy,uWide;\n' + s.fragmentShader
        },
        vert: (s) => {
          if (cyEye)
            s.vertexShader = 'varying vec3 vR3;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvR3=position;')
        },
        uniforms: this.eu,
      },
    )
    for (const m of this.meshes) {
      if (m === main) m.material = base
      else if (m.material.name === 'eyes') m.material = this.eyeMat(eyes)
      else m.material = dress(new THREE.MeshStandardMaterial({ color: '#d9566a', roughness: 0.5 }), 'mouth')
    }
    this.furry(main, col, orm, shells, furLen, density)
    /* bones: remember the rest pose so every pose can be written in plain "body" axes (x = his left, y = up, z = forward) */
    this.b = {}
    this.rest = {}
    g.scene.updateMatrixWorld(true)
    const rq = Q()
    g.scene.getWorldQuaternion(rq).invert()
    g.scene.traverse((b) => {
      if (b.isBone) {
        const n = b.name.replace('CC_Base_', '')
        const pw = Q()
        b.parent.getWorldQuaternion(pw).premultiply(rq)
        this.b[n] = b
        this.rest[n] = { q: b.quaternion.clone(), p: b.position.clone(), pw, pi: pw.clone().invert() }
      }
    })
    this.fix = {}
    const wp = (n) => this.b[n].getWorldPosition(V()).applyQuaternion(rq)
    for (const [S, q] of [
      ['L', 1],
      ['R', -1],
    ]) {
      const d = wp(S + '_Hand')
          .sub(wp(S + '_Upperarm'))
          .normalize(),
        c = Q().setFromUnitVectors(V(q, 0, 0), d)
      if (d.x * q < 0.97) this.fix[S] = { c, i: c.clone().invert() }
    }
    this.cur = {}
    for (const n in this.b) this.cur[n] = this.rest[n].q.clone()
    this.hug = {}
    for (const t of g.animations.find((a) => a.name === 'hug').tracks)
      if (t.name.endsWith('.quaternion')) this.hug[t.name.split('.')[0].replace('CC_Base_', '')] = Q().fromArray(t.values)
    const foot = (n) => {
      const v = V()
      this.b[n].getWorldPosition(v)
      return v.y
    }
    this.feet = ['L_Foot', 'L_ToeBase', 'R_Foot', 'R_ToeBase'].map((n) => [this.b[n], foot(n)])
    this.hipY = foot('Hip')
    this.springs = springs.map(([n, k, c, g = 0]) => ({ b: this.b[n], k, c, g, p: null, v: V(), len: 0 }))
    for (const s of this.springs) {
      const kid = s.b.children.find((x) => x.isBone)
      s.len = kid ? kid.position.length() : 12 / (scale > 1 ? 1 : 100)
    }
    this.morph = {}
    main.morphTargetDictionary && Object.keys(main.morphTargetDictionary).forEach((k) => (this.morph[k] = 0))
    this.look = { x: 0, y: 0, tx: 0, ty: 0 }
    this.face = { lid: 0, happy: 0, wide: 0, brow: 0, smile: 0.2, puff: 0, soft: 0.8 }
    this.f = { ...this.face }
    this.blinkAt = 2
    this.ph = 0
    this.speed = 0
    this.t = Math.random() * 9
    this.w = {}
    this.wag = 0.5
    this.ground = 0
    this.root.userData.actor = this
  }
  /* fur: thin copies of the skin, each a little further out, cut into strands */
  furry(main, col, orm, N, L, D) {
    const g = main.geometry,
      uv = g.attributes.uv,
      cv = document.createElement('canvas'),
      S = (cv.width = cv.height = 256),
      x = cv.getContext('2d', { willReadFrequently: true })
    x.drawImage(orm.image, 0, 0, S, S)
    const d = x.getImageData(0, 0, S, S).data
    const f = (i) => d[(min(S - 1, (uv.getY(i) * S) | 0) * S + min(S - 1, (uv.getX(i) * S) | 0)) * 4 + 2],
      ix = g.index.array,
      keep = []
    for (let i = 0; i < ix.length; i += 3)
      if (
        max(f(ix[i]), f(ix[i + 1]), f(ix[i + 2])) > 20 &&
        (!this.only || this.only(g.attributes.position.getX(ix[i]), g.attributes.position.getY(ix[i]), g.attributes.position.getZ(ix[i])))
      )
        keep.push(ix[i], ix[i + 1], ix[i + 2])
    const fg = new THREE.BufferGeometry()
    for (const k in g.attributes) fg.setAttribute(k, g.attributes[k])
    fg.morphAttributes = g.morphAttributes
    fg.morphTargetsRelative = g.morphTargetsRelative
    fg.setIndex(keep)
    this.shells = []
    for (let i = 1; i <= N; i++) {
      const h = i / N,
        m = dress(new THREE.MeshStandardMaterial({ map: col, aoMap: orm, roughness: 0.92, alphaToCoverage: true, envMapIntensity: 0.9 }), 'fur' + D, {
          uniforms: { uH: { value: h }, uDrag: this.drag, uFur: { value: orm }, uL: { value: L } },
          vert: (s) => {
            s.vertexShader =
              'uniform sampler2D uFur;uniform float uH,uL;uniform vec3 uDrag;varying float vF;\n' +
              s.vertexShader
                .replace(
                  '#include <morphtarget_vertex>',
                  `#include <morphtarget_vertex>
        vF=textureLod(uFur,uv,0.).b;transformed+=normal*uL*vF*uH;`,
                )
                .replace(
                  'vAir=mvPosition.xyz;',
                  `mvPosition.xyz+=(viewMatrix*vec4(uDrag,0.)).xyz*uL*${this.scale.toFixed(3)}*vF*uH*uH;vAir=mvPosition.xyz;`,
                )
          },
          frag: (s) => {
            s.fragmentShader =
              'uniform float uH;varying float vF;\n' +
              FUR() +
              s.fragmentShader.replace(
                '#include <map_fragment>',
                `#include <map_fragment>
        {if(vF<.06)discard;vec2 g=vMapUv*${D.toFixed(1)};vec2 id=floor(g);float r=hs(id),fw=clamp(max(length(dFdx(g)),length(dFdy(g)))*1.1-.35,0.,1.);
        float d=length(fract(g)-.5-(vec2(hs(id+3.1),hs(id+7.7))-.5)*.9),e=(.3+.7*r),w=(1.-uH/e)*.72;float a=mix(smoothstep(w,w-.12,d),step(uH,.62),fw);if(uH>e&&fw<.6)a=0.;if(a<.3)discard;diffuseColor.a=a;
        diffuseColor.rgb*=mix(.66,1.16,uH)*(.9+.2*r);}`,
              )
          },
        })
      const s = new THREE.SkinnedMesh(fg, m)
      s.bind(main.skeleton, main.bindMatrix)
      s.morphTargetInfluences = main.morphTargetInfluences
      s.morphTargetDictionary = main.morphTargetDictionary
      s.frustumCulled = false
      s.receiveShadow = true
      main.parent.add(s)
      s.position.copy(main.position)
      s.quaternion.copy(main.quaternion)
      s.scale.copy(main.scale)
      this.shells.push(s)
    }
  }
  /* eyes are drawn live, so they can look, blink, widen and squeeze shut */
  eyeMat(e) {
    return dress(new THREE.MeshStandardMaterial({ roughness: 0.18, envMapIntensity: 0.7 }), 'eye', {
      uniforms: this.eu,
      vert: (s) => {
        s.vertexShader =
          'varying vec3 vE;\n' +
          s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=position;').replace(
            '#include <beginnormal_vertex>',
            `#include <beginnormal_vertex>
        {vec2 q=vec2(abs(position.x)-.0555,position.y-.928)/.03;objectNormal=normalize(vec3(q.x*.5*sign(position.x)+sign(position.x)*.2,q.y*.45,1.));}`,
          )
      },
      frag: (s) => {
        s.fragmentShader =
          `varying vec3 vE;uniform vec2 uLook;uniform float uLid,uHappy,uWide,uSpark;
        float disc(vec2 p,vec2 r){return smoothstep(1.06,.94,length(p/r));}\n` +
          s.fragmentShader
            .replace(
              '#include <map_fragment>',
              `
        float sd=sign(vE.x);vec2 p=vec2(vE.x-sd*.0565,vE.y-.929)/.0225;                      // real left/right, both eyes
        vec2 c=uLook*vec2(.62,.42)+vec2(-sd*.12,0.);vec2 q=p-c;float big=1.+uWide*.1;
        vec3 col=mix(vec3(.74,.88,.95),vec3(.95,.985,1.),smoothstep(1.1,-.2,p.y));
        float ir=disc(q,vec2(.88,1.12)*big);vec3 ic=mix(vec3(.16,.5,.95),vec3(.008,.035,.2),smoothstep(-1.,.55,q.y));ic=mix(ic,vec3(.4,.85,1.),disc(q-vec2(0.,-.72),vec2(.5,.3))*.75);
        ic=mix(vec3(.003,.012,.07),ic,disc(q,vec2(.74,.97)*big));col=mix(col,ic,ir);
        col=mix(col,vec3(.002,.004,.02),disc(q,vec2(.36,.52)*(1.+uWide*.35)));
        vec2 hl=vec2(-.3,.46);float w=disc(q-hl,vec2(.27,.3)*(1.+uSpark*.35))+disc(q-vec2(.34,-.42),vec2(.13,.14)*(1.+uSpark))+uSpark*disc(q-vec2(-.42,-.3),vec2(.1));
        col=mix(col,vec3(1.35),clamp(w,0.,1.));
        vec3 fur=vec3(.03,.125,.62),ink=vec3(.004,.008,.025);
        float up=mix(1.75+uWide*.4,-.62,uLid)-.12*p.x*sd+(.26*uLid-.1)*p.x*p.x;          // upper lid
        col=mix(col,ink,smoothstep(up-.26,up-.18,p.y));col=mix(col,fur,smoothstep(up-.02,up+.05,p.y));
        float arc=.32-.52*p.x*p.x;float line=smoothstep(.2,.13,abs(p.y-arc)/sqrt(1.+p.x*p.x));  // ^ ^
        col=mix(col,mix(mix(fur,vec3(.86,.9,1.),smoothstep(.3,-.6,p.y-arc)*0.),ink,line),smoothstep(.45,.55,uHappy));
        diffuseColor.rgb=col;`,
            )
            .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=col*.16;')
      },
    })
  }

  /* ---- poses. each writes {bone:[x,y,z]} in radians, body axes ------------ */
  get ZERO() {
    return {
      L_Upperarm: [0, 0, -1.22],
      R_Upperarm: [0, 0, 1.22],
      L_Forearm: [0, -0.28, 0],
      R_Forearm: [0, 0.28, 0],
      L_Clavicle: [0, 0, -0.06],
      R_Clavicle: [0, 0, 0.06],
    }
  }
  idle(t) {
    const b = sin(t * 1.7),
      s = sin(t * 0.53)
    return {
      ...this.ZERO,
      Hip: [0, s * 0.05, s * 0.025],
      Spine01: [0.02 + b * 0.012, 0, -s * 0.03],
      Spine02: [-0.02 + b * 0.02, -s * 0.04, -s * 0.02],
      L_Upperarm: [b * 0.02, 0, -1.2 - b * 0.02],
      R_Upperarm: [b * 0.02, 0, 1.2 + b * 0.02],
      L_Forearm: [0, -0.3 - b * 0.03, 0],
      R_Forearm: [0, 0.3 + b * 0.03, 0],
      L_Thigh: [-0.02, 0, 0.05 - s * 0.03],
      R_Thigh: [-0.02, 0, -0.05 - s * 0.03],
      Head: [0, 0, s * 0.04],
    }
  }
  gait(ph, r) {
    // r: 0 walk … 1 run
    const A = mix(0.46, 0.86, r),
      c = cos(ph),
      s = sin(ph),
      k = (x) => max(0, sin(x)) ** 1.2,
      K = mix(1.05, 1.75, r)
    const kl = 0.1 + mix(0.08, 0.25, r) * k(ph + 0.5) + K * k(ph - PI + 0.55),
      kr = 0.1 + mix(0.08, 0.25, r) * k(ph + PI + 0.5) + K * k(ph + 0.55),
      ar = mix(0.52, 0.95, r),
      el = mix(0.5, 1.75, r)
    return {
      Hip: [mix(0.03, 0.1, r), c * mix(0.1, 0.16, r), s * mix(0.045, 0.03, r)],
      Spine01: [mix(0.02, 0.14, r), -c * 0.1, -s * 0.03],
      Spine02: [mix(0.03, 0.1, r), -c * mix(0.12, 0.2, r), -s * 0.03],
      L_Thigh: [-A * c - mix(0.05, 0.2, r), 0, 0.02],
      R_Thigh: [A * c - mix(0.05, 0.2, r), 0, -0.02],
      L_Calf: [kl, 0, 0],
      R_Calf: [kr, 0, 0],
      L_Foot: [-0.22 * max(0, c) + 0.5 * k(ph - 2.2) * (1 - r * 0.3) - kl * 0.12, 0, 0],
      R_Foot: [-0.22 * max(0, -c) + 0.5 * k(ph + PI - 2.2) * (1 - r * 0.3) - kr * 0.12, 0, 0],
      L_Upperarm: [ar * c + 0.1, 0, -1.2 + r * 0.1],
      R_Upperarm: [-ar * c + 0.1, 0, 1.2 - r * 0.1],
      L_Forearm: [0, -el - 0.2 * c, 0],
      R_Forearm: [0, el - 0.2 * c, 0],
      L_Hand: [0, 0, 0.1 * s],
      R_Hand: [0, 0, 0.1 * s],
      Head: [-mix(0.02, 0.2, r) + abs(s) * 0.035, -c * 0.04, -s * 0.03],
    }
  }
  wave(t) {
    const w = sin(t * 9) * 0.38
    return {
      ...this.idle(t),
      R_Upperarm: [-0.35, -0.1, -0.12],
      R_Forearm: [0, 0.25, -1.15 + w],
      R_Hand: [0, 0, w * 0.6],
      Spine02: [0, 0.08, -0.08],
      Head: [0, 0, 0.12],
    }
  }
  open(t) {
    return {
      ...this.idle(t),
      L_Upperarm: [-0.35, -0.55, -0.05 + sin(t * 8) * 0.05],
      R_Upperarm: [-0.35, 0.55, 0.05 - sin(t * 8) * 0.05],
      L_Forearm: [0, -0.35, 0],
      R_Forearm: [0, 0.35, 0],
      Spine02: [-0.08, 0, 0],
      Head: [-0.05, 0, 0.05],
    }
  }
  gasp(t) {
    return {
      ...this.idle(t),
      L_Upperarm: [-0.62, 0.1, -1.05],
      R_Upperarm: [-0.62, -0.1, 1.05],
      L_Forearm: [0, -2.05, 0.25],
      R_Forearm: [0, 2.05, -0.25],
      L_Hand: [0, -0.3, 0],
      R_Hand: [0, 0.3, 0],
      Spine02: [-0.1, 0, 0],
      Head: [-0.06, 0, 0],
    }
  }
  blow(t) {
    return {
      ...this.idle(t),
      Hip: [0.06, 0, 0],
      Spine01: [0.24, 0, 0],
      Spine02: [0.2, 0, 0],
      Head: [-0.06, 0, 0],
      L_Upperarm: [0.35, 0, -1.05],
      R_Upperarm: [0.35, 0, 1.05],
      L_Forearm: [0, -0.7, 0],
      R_Forearm: [0, 0.7, 0],
      L_Thigh: [-0.05, 0, 0.05],
      R_Thigh: [-0.05, 0, -0.05],
    }
  }
  cheer(t) {
    const j = sin(t * 11)
    return {
      ...this.idle(t),
      L_Upperarm: [-0.2, 0, 1.0 + j * 0.12],
      R_Upperarm: [-0.2, 0, -1.0 + j * 0.12],
      L_Forearm: [0, -0.5, 0.45],
      R_Forearm: [0, 0.5, -0.45],
      Spine02: [-0.12, 0, 0],
      Head: [-0.18, 0, j * 0.06],
    }
  }
  sit(t) {
    const b = sin(t * 1.5),
      k = sin(t * 1.1)
    return {
      Hip: [-0.12, 0, 0],
      Spine01: [0.1 + b * 0.01, 0, 0],
      Spine02: [0.1 + b * 0.02, 0, 0],
      L_Thigh: [-1.42, 0, 0.1],
      R_Thigh: [-1.42, 0, -0.1],
      L_Calf: [1.3 + k * 0.16, 0, 0],
      R_Calf: [1.3 - k * 0.16, 0, 0],
      L_Foot: [0.15, 0, 0],
      R_Foot: [0.15, 0, 0],
      L_Upperarm: [0.42, 0, -1.1],
      R_Upperarm: [0.42, 0, 1.1],
      L_Forearm: [0, -0.12, 0],
      R_Forearm: [0, 0.12, 0],
      L_Hand: [0, 0, 0.7],
      R_Hand: [0, 0, -0.7],
      Head: [-0.08, 0, 0],
    }
  }
  sleep(t) {
    const b = sin(t * 1.15)
    return {
      Hip: [-0.02, 0, 0],
      Waist: [0.2, 0, 0],
      Spine01: [0.24 + b * 0.02, 0, 0],
      Spine02: [0.2 + b * 0.03, 0, 0.04],
      L_Thigh: [-2.28, 0, 0.16],
      R_Thigh: [-2.28, 0, -0.16],
      L_Calf: [2.5, 0, 0],
      R_Calf: [2.5, 0, 0],
      L_Foot: [0.12, 0, 0],
      R_Foot: [0.12, 0, 0],
      L_Upperarm: [-0.72, 0, -1.2],
      R_Upperarm: [-0.72, 0, 1.2],
      L_Forearm: [0, -0.95, -0.75],
      R_Forearm: [0, 0.95, 0.75],
      NeckTwist01: [-0.05, 0, 0],
      Head: [-0.12 + b * 0.03, 0.05, 0.22],
    }
  }
  /* w = {pose:weight}. weights are eased by the caller */
  pose(w, dt) {
    this.t += dt
    const t = this.t,
      list = []
    let sum = 0
    for (const k in w)
      if (w[k] > 0.001) {
        list.push([k, w[k]])
        sum += w[k]
      }
    const e = new THREE.Euler(),
      d = Q()
    let first = true,
      acc = 0
    for (const [k, wk] of list) {
      const p = k === 'hug' ? null : k === 'gait' ? this.gait(this.ph, this.run || 0) : this[k](t)
      acc += wk
      const a = wk / acc
      for (const n in this.b) {
        const R = this.rest[n]
        if (p) {
          const v = p[n]
          if (v) {
            e.set(v[0], v[1], v[2], 'XYZ')
            d.setFromEuler(e)
            const F = this.fix[n[0]]
            if (F && /^._(Upperarm|Forearm|Hand)$/.test(n)) {
              if (n[2] === 'U') d.multiply(F.i)
              else d.premultiply(F.c).multiply(F.i)
            }
            d.premultiply(R.pi).multiply(R.pw).multiply(R.q)
          } else d.copy(R.q)
        } else d.copy(this.hug[n] || R.q)
        first ? this.cur[n].copy(d) : this.cur[n].slerp(d, a)
      }
      first = false
    }
    for (const n in this.b) this.b[n].quaternion.copy(this.cur[n])
  }
  add(n, x, y, z) {
    const b = this.b[n]
    if (!b) return
    const R = this.rest[n],
      d = Q().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'))
    d.premultiply(R.pi).multiply(R.pw)
    b.quaternion.premultiply(d)
  }
  /* put the lowest foot on the floor, whatever the pose is doing */
  land(seat = 0, flight = 0) {
    this.root.updateMatrixWorld(true)
    const v = V()
    let lo = 9
    for (const [b, h] of this.feet) {
      b.getWorldPosition(v)
      lo = min(lo, v.y - this.root.position.y - h)
    }
    this.b.Hip.getWorldPosition(v)
    const sy = -(v.y - this.root.position.y) + (0.2 * this.scale) / 1.667
    this.root.position.y = this.ground + mix(-lo, sy, seat) + flight
  }
  lookAt(p, amt = 1) {
    if (!p) {
      this.look.tx = this.look.ty = 0
      return
    }
    const h = V()
    this.b.Head.getWorldPosition(h)
    const d = p.clone().sub(h).applyQuaternion(this.root.getWorldQuaternion(Q()).invert())
    this.look.tx = clamp(Math.atan2(d.x, d.z), -1.25, 1.25) * amt
    this.look.ty = clamp(Math.atan2(d.y, hypot(d.x, d.z)), -0.6, 0.7) * amt
  }
  live(dt, { breath = 1 } = {}) {
    const L = this.look,
      f = this.f,
      t = this.t
    L.x = damp(L.x, L.tx, 5.5, dt)
    L.y = damp(L.y, L.ty, 5.5, dt)
    this.add('NeckTwist01', -L.y * 0.25, L.x * 0.25, 0)
    this.add('Head', -L.y * 0.55, L.x * 0.5, L.x * 0.06)
    for (const k in f) f[k] = damp(f[k], this.face[k], k === 'lid' ? 14 : 9, dt)
    this.blinkAt -= dt
    if (this.blinkAt < 0) this.blinkAt = Math.random() < 0.2 ? 0.28 : 1.6 + Math.random() * 3.6
    const bl = this.blinkAt < 0.15 ? sin((this.blinkAt / 0.15) * PI) : 0,
      lid = max(f.lid, bl)
    if (this.eu) {
      this.eu.uLook.value.set(clamp((L.tx - L.x) * 1.6 + L.tx * 0.45, -0.9, 0.9), clamp((L.ty - L.y) * 1.6 + L.ty * 0.4, -0.8, 0.8))
      this.eu.uLid.value = lid
      this.eu.uHappy.value = f.happy
      this.eu.uWide.value = f.wide
      this.eu.uSpark.value = f.wide * 0.7
    }
    const m = this.main.morphTargetInfluences,
      D = this.main.morphTargetDictionary
    for (const mm of this.meshes) {
      const i = mm.morphTargetInfluences,
        d = mm.morphTargetDictionary
      if (!i) continue
      if (d.smile != null) i[d.smile] = f.smile
      if (d.soft != null) i[d.soft] = f.soft
      if (d.puff != null) i[d.puff] = f.puff
      if (d.blink != null) i[d.blink] = max(lid, f.happy)
      if (d['vrc.v_ih'] != null) i[d['vrc.v_ih']] = max(0, f.smile - 0.25) * 0.7
    }
    for (const [s, q] of [
      ['browL', 1],
      ['browR', -1],
    ])
      if (this.b[s]) {
        const r = this.rest[s]
        this.b[s].position.copy(r.p)
        this.add(s, 0, 0, -q * (f.brow * 0.42))
        this.b[s].position.y += 0
        const up = f.wide * 1.3 + f.happy * 0.9 + f.brow * 0.35 - f.puff * 0.3
        this.b[s].position.addScaledVector(V(0, 1, 0).applyQuaternion(r.pi), up)
      }
    /* wag: the root swings, the rest follows a little later. mood changes ease in, so it never jumps between speeds */
    const wg = (this.wagV = damp(this.wagV ?? this.wag, clamp(this.wag), 1.1, dt)),
      ws = (this.wagT = (this.wagT || 0) + dt * mix(1.3, 6.2, wg)),
      swell = 0.86 + 0.14 * sin(t * 0.6)
    for (let i = 0; i < 7; i++) {
      const n = this.b['tail' + i] ? 'tail' + i : 'Tail0' + (i + 1)
      if (this.b[n]) this.add(n, 0, sin(ws - i * 0.3) * swell * (i ? mix(0.02, 0.052, wg) : mix(0.06, 0.23, wg)), 0)
    }
    if (this.shake) {
      this.shakeT = (this.shakeT || 0) + dt
      this.add('Head', 0, sin(this.shakeT * 15) * this.shake * 0.34, 0)
      this.shake = max(0, this.shake - dt * 1.15)
    } else this.shakeT = 0
    this.ears = damp(this.ears || 0, this.earT || 0, 10, dt)
    const tw = (this.twitch = (this.twitch || 0) * exp(-dt * 7))
    for (const [s, q] of [
      ['earL', 1],
      ['earR', -1],
    ])
      if (this.b[s]) this.add(s, -this.ears * 0.25, 0, q * (-this.ears * 0.45 + (q > 0 ? 1 : 0.4) * sin(t * 40) * tw * 0.4))
    this.wobble(dt)
  }
  /* loose bits lag behind and overshoot */
  wobble(dt) {
    this.root.updateMatrixWorld(true)
    const h = V(),
      q = Q(),
      ax = V(),
      T = V(),
      d = Q(),
      pq = Q()
    dt = min(dt, 0.05)
    const n = max(1, Math.ceil(dt / 0.0085)),
      st = dt / n,
      sc = V()
    for (const s of this.springs) {
      const b = s.b
      b.getWorldPosition(h)
      b.getWorldQuaternion(q)
      b.getWorldScale(sc)
      const len = s.len * sc.x
      ax.set(0, 1, 0).applyQuaternion(q)
      T.copy(h).addScaledVector(ax, len)
      if (!s.p || s.p.distanceTo(T) > len * 4 + 1) {
        s.p = T.clone()
        s.v.set(0, 0, 0)
      }
      for (let i = 0; i < n; i++) {
        s.v.addScaledVector(ax.copy(T).sub(s.p), s.k * st).multiplyScalar(exp(-s.c * st))
        s.v.y -= s.g * st
        s.p.addScaledVector(s.v, st)
      }
      const a = T.clone().sub(h).normalize(),
        c = s.p.clone().sub(h).normalize()
      if (a.dot(c) < 0.35) c.lerp(a, 0.5).normalize()
      s.p.copy(h).addScaledVector(c, len)
      d.setFromUnitVectors(a, c)
      b.parent.getWorldQuaternion(pq).invert()
      b.quaternion.copy(pq.multiply(d.multiply(q)))
      b.updateMatrixWorld(true)
    }
    const v = V()
    this.b.Head.getWorldPosition(v)
    if (this.lastHead) {
      const vel = v.clone().sub(this.lastHead).divideScalar(max(dt, 0.008)).clampLength(0, 6)
      this.drag.value.lerp(V(sin(t0() * 1.3) * 0.12, -0.4, 0).addScaledVector(vel, -0.22), 1 - exp(-8 * dt))
    }
    this.lastHead = v
  }
  still() {
    for (const s of this.springs) s.p = null
    this.lastHead = null
  }
}
const t0 = () => performance.now() / 1000
export const SPRINGS = {
  danky: [
    ...[0, 1, 2, 3, 4, 5].map((i) => ['tail' + i, 120 - i * 8, 17, 1]),
    ...['earL', 'earR'].map((n) => [n, 420, 13]),
    ...['earTipL', 'earTipR'].map((n) => [n, 240, 9]),
    ...['coatFL', 'coatFR', 'coatBL', 'coatBR'].map((n) => [n, 90, 7, 1.5]),
    ['fringe', 300, 11],
  ],
  cypher: [1, 2, 3, 4, 5, 6, 7].map((i) => ['Tail0' + i, 110 - i * 6, 17, 1]),
}
