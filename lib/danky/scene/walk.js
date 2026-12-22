// The director: input, walking, camera, story beats, sound, and the final lens.
// mount(root, opts) finds its buttons and panels inside `root` by id (components/danky/Walk.tsx draws them) and returns a stop function.
import * as THREE from 'three'
import { loadActor, air, sin, cos, abs, min, max, PI, exp, clamp, mix, ss, damp } from './actor.js'
import { build, setTime, sky, pathX, LEN, PIER, LAND, WATER, V } from './world.js'
import { CAST } from './cast.js'
import { places } from './places.js'
const Q = () => new THREE.Quaternion(),
  END = LEN - 2.25

export function mount(root, opts) {
  const $ = (i) => root.querySelector('#' + i),
    RM = matchMedia('(prefers-reduced-motion: reduce)').matches,
    TOUCH = matchMedia('(pointer:coarse)').matches
  const life = new AbortController()
  let dead = false,
    raf = 0
  const listen = (el, t, f, o = {}) => el.addEventListener(t, f, { ...o, signal: life.signal })
  const timers = new Set(),
    later = (f, ms) => {
      const id = setTimeout(() => {
        timers.delete(id)
        if (!dead) f()
      }, ms)
      timers.add(id)
    }
  const HAND = getComputedStyle($('ltext')).fontFamily
  const canvas = document.createElement('canvas')
  canvas.className = 'scene'
  canvas.setAttribute('role', 'img')
  canvas.setAttribute('aria-label', 'A 3D scene. Danky walks from rice fields, across the sea on floating photographs, to a city at night.')
  const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
  root.prepend(canvas)
  R.shadowMap.enabled = true
  R.shadowMap.type = THREE.PCFShadowMap
  R.toneMapping = THREE.NoToneMapping
  R.info.autoReset = true
  const S = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(30, 1, 0.1, 900),
    mir = new THREE.PerspectiveCamera(30, 1, 0.1, 900)
  const sun = new THREE.DirectionalLight('#fff', 3)
  sun.dir = V(0, 1, 0)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(TOUCH ? 1536 : 2048)
  sun.shadow.normalBias = 0.025
  sun.shadow.bias = -0.0004
  sun.shadow.radius = 3.5
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 60 })
  const hemi = new THREE.HemisphereLight('#fff', '#888', 1),
    fill = new THREE.PointLight('#cfe4ff', 0, 14, 1.4),
    warm = [new THREE.PointLight('#ffb066', 0, 16, 1.5), new THREE.PointLight('#ffb066', 0, 16, 1.5)]
  warm[0].position.set(4.6, 4, LEN - 3.6)
  warm[1].position.set(-4.6, 4, LEN + 1.5)
  S.add(sun, sun.target, hemi, fill, ...warm)
  const L = { sun, hemi, exposure: 1, night: 0 }
  const W = build(S, { q: TOUCH ? 0.55 : 1, hand: HAND })
  W.cam = cam
  {
    const e = new THREE.Scene(),
      d = W.dome.clone()
    d.material = W.dome.material
    setTime(16, L)
    e.add(d)
    const p = new THREE.PMREMGenerator(R)
    S.environment = p.fromScene(e, 0.02, 0.1, 500).texture
    S.environmentIntensity = 0.35
    p.dispose()
  }

  /* ---- the lens: depth of field, bloom and a filmic curve in one pass ---- */
  let rt,
    mt,
    W0 = 0,
    H0 = 0,
    dpr = min(devicePixelRatio || 1, TOUCH ? 1.6 : 1.75)
  const pu = {
    uMap: { value: null },
    uZ: { value: null },
    uRes: { value: new THREE.Vector2() },
    uNF: { value: new THREE.Vector2(0.1, 900) },
    uFocus: { value: 5 },
    uAp: { value: 1 },
    uT: air.uT,
    uFade: { value: 1 },
    uEx: { value: 1 },
    uVig: { value: 1 },
  }
  const ps = new THREE.Scene(),
    pc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  ps.add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: pu,
        vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: `uniform sampler2D uMap,uZ;uniform vec2 uRes,uNF;uniform float uFocus,uAp,uT,uFade,uEx,uVig;varying vec2 u;
 float dz(vec2 p){float z=texture2D(uZ,p).r;return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));}
 float coc(float d){float c=(d-uFocus)/d;return clamp(c<0.?c*1.4+.05:max(0.,c-.12),-1.,1.)*uAp;}
 float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
 vec3 tone(vec3 c){c*=uEx;float x=min(c.r,min(c.g,c.b));float o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<.72)return c;float d=1.-.72;float n=1.-d*d/(p+d-.72);c*=n/p;float g=1.-1./(.12*(p-n)+1.);return mix(c,vec3(n),g);}
 void main(){vec2 px=1./uRes;float d0=dz(u),c0=coc(d0);float mr=uRes.y*.0125;vec3 s=texture2D(uMap,u).rgb,acc=min(s,vec3(12.));float tw=1.;float rot=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283;
  for(int i=1;i<TAPS;i++){float r=sqrt(float(i)/float(TAPS)),a=float(i)*2.39996+rot;vec2 o=vec2(cos(a),sin(a))*r;vec2 p=u+o*mr*px;float ds=dz(p),c=coc(ds);float use=ds<d0?abs(c):min(abs(c),abs(c0));float k=smoothstep(r-.12,r+.06,use);acc+=min(texture2D(uMap,p).rgb,vec3(12.))*k;tw+=k;}
  vec3 c=acc/tw;vec3 b=vec3(0.);for(int i=0;i<6;i++){float a=float(i)*1.0472+rot*.2;vec2 o=vec2(cos(a),sin(a));b+=textureLod(uMap,u+o*px*7.,3.).rgb*.5+textureLod(uMap,u+o*px*22.,4.6).rgb*.3+textureLod(uMap,u+o*px*60.,6.).rgb*.2;}b/=6.;c+=max(b-.75,0.)*.55+b*.035;
  vec2 q=(u-.5);c*=1.-uVig*dot(q,q)*.55;c=tone(c);c=mix(c,c*c*(3.-2.*c),.16);c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.06);gl_FragColor=vec4(c*uFade,1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb+=(h(gl_FragCoord.xy+fract(uT)*61.)-.5)*.014;}`.replace(/TAPS/g, TOUCH ? '18' : '30'),
      }),
    ),
  )
  function size(w1 = innerWidth, h1 = innerHeight) {
    W0 = w1
    H0 = h1
    R.setPixelRatio(dpr)
    R.setSize(W0, H0, false)
    const w = (W0 * dpr) | 0,
      h = (H0 * dpr) | 0
    rt?.depthTexture?.dispose()
    rt?.dispose()
    mt?.dispose()
    rt = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      samples: 4,
      depthTexture: new THREE.DepthTexture(w, h),
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
    })
    mt = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { type: THREE.HalfFloatType, samples: 0 })
    pu.uMap.value = rt.texture
    pu.uZ.value = rt.depthTexture
    pu.uRes.value.set(w, h)
    W.water.uMir.value = mt.texture
    cam.aspect = W0 / H0
    cam.updateProjectionMatrix()
  }
  listen(window, 'resize', () => {
    if (innerWidth !== W0 || abs(innerHeight - H0) > 90 || !TOUCH) size()
  })
  size()
  const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
  function mirror() {
    mir.copy(cam)
    const p = cam.position.clone(),
      f = V(0, 0, -1).applyQuaternion(cam.quaternion),
      up = V(0, 1, 0).applyQuaternion(cam.quaternion)
    mir.position.set(p.x, 2 * WATER - p.y, p.z)
    mir.up.set(up.x, -up.y, up.z)
    mir.lookAt(p.x + f.x, 2 * WATER - p.y - f.y, p.z + f.z)
    mir.up.set(0, 1, 0)
    mir.updateMatrixWorld(true)
    W.water.uTM.value.copy(bias).multiply(mir.projectionMatrix).multiply(mir.matrixWorldInverse)
    const hide = [W.waterMesh, ...W.rice, ...D.shells, ...(K ? K.shells : [])],
      vis = hide.map((o) => o.visible)
    hide.forEach((o) => (o.visible = false))
    R.shadowMap.autoUpdate = true
    R.setRenderTarget(mt)
    R.render(S, mir)
    R.shadowMap.autoUpdate = false
    hide.forEach((o, i) => (o.visible = vis[i]))
  }

  /* ---- sound ---- */
  let ac,
    out,
    mute = false,
    sched = []
  const hz = (n) => 440 * 2 ** ((n - 69) / 12)
  const TUNE = [
      [67, 0.75],
      [67, 0.25],
      [69, 1],
      [67, 1],
      [72, 1],
      [71, 2],
      [67, 0.75],
      [67, 0.25],
      [69, 1],
      [67, 1],
      [74, 1],
      [72, 2],
      [67, 0.75],
      [67, 0.25],
      [79, 1],
      [76, 1],
      [72, 1],
      [71, 1],
      [69, 1.6],
      [77, 0.75],
      [77, 0.25],
      [76, 1],
      [72, 1],
      [74, 1],
      [72, 3],
    ],
    BASS = [48, 48, 48, 48, 48, 43, 43, 43, 43, 43, 43, 48, 48, 48, 48, 48, 48, 41, 41, 41, 41, 48, 48, 43, 48]
  function audio() {
    if (!ac) {
      try {
        ac = new (window.AudioContext || window.webkitAudioContext)()
      } catch {
        return
      }
      out = ac.createGain()
      out.gain.value = mute ? 0 : 0.8
      const cp = ac.createDynamicsCompressor(),
        d = ac.createDelay(1),
        f = ac.createGain(),
        l = ac.createBiquadFilter()
      d.delayTime.value = 0.34
      f.gain.value = 0.36
      l.type = 'lowpass'
      l.frequency.value = 2100
      out.connect(cp)
      cp.connect(ac.destination)
      bless()
      out.connect(d)
      d.connect(l)
      l.connect(f)
      f.connect(d)
      f.connect(cp)
      const n = ac.sampleRate * 4,
        b = ac.createBuffer(1, n, ac.sampleRate),
        q = b.getChannelData(0)
      let y = 0
      for (let i = 0; i < n; i++) {
        y = y * 0.985 + (Math.random() * 2 - 1) * 0.015
        q[i] = y * 6
      }
      const s = ac.createBufferSource()
      s.buffer = b
      s.loop = true
      const bf = ac.createBiquadFilter()
      bf.type = 'lowpass'
      bf.frequency.value = 700
      const g = ac.createGain()
      g.gain.value = 0
      s.connect(bf)
      bf.connect(g)
      g.connect(out)
      s.start()
      audio.air = [bf, g]
    }
    if (ac.state === 'suspended') ac.resume()
  }
  function ting(n, at = 0, g = 0.16, len = 2.2) {
    if (!ac) return
    const f = hz(n),
      t = ac.currentTime + at,
      a = ac.createGain()
    a.gain.setValueAtTime(0, t)
    a.gain.linearRampToValueAtTime(g, t + 0.005)
    a.gain.exponentialRampToValueAtTime(0.0001, t + len)
    a.connect(out)
    for (const [m, k, l] of [
      [1, 1, len],
      [2.76, 0.22, 0.35],
      [5.4, 0.09, 0.12],
      [2, 0.18, len * 0.6],
    ]) {
      const o = ac.createOscillator(),
        b = ac.createGain()
      o.frequency.value = f * m
      b.gain.setValueAtTime(k, t)
      b.gain.exponentialRampToValueAtTime(0.0001, t + l)
      o.connect(b)
      b.connect(a)
      o.start(t)
      o.stop(t + len)
      sched.push(o)
    }
    if (sched.length > 400) sched = sched.slice(-200)
  }
  function puff(len = 0.12, f = 500, g = 0.1, q = 0.7, to) {
    if (!ac) return
    const n = (ac.sampleRate * len) | 0,
      b = ac.createBuffer(1, n, ac.sampleRate),
      d = b.getChannelData(0)
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2
    const s = ac.createBufferSource(),
      l = ac.createBiquadFilter(),
      a = ac.createGain()
    s.buffer = b
    l.type = 'bandpass'
    l.Q.value = q
    l.frequency.value = f
    if (to) l.frequency.exponentialRampToValueAtTime(to, ac.currentTime + len)
    a.gain.value = g
    s.connect(l)
    l.connect(a)
    a.connect(out)
    s.start()
  }
  /* one video element for every clip. touching it during a tap is what lets it play with sound later on phones */
  const clip = document.createElement('video')
  clip.loop = true
  clip.playsInline = true
  clip.preload = 'auto'
  clip.setAttribute('playsinline', '')
  function bless() {
    clip.muted = true
    clip.play().catch(() => {})
    clip.pause()
  }
  function hush() {
    for (const o of sched)
      try {
        o.stop()
      } catch {}
    sched = []
  }
  let ni = 0
  function step() {
    const water = st.s > PIER - 3.6 && st.s < LAND
    puff(water ? 0.1 : 0.09, water ? 320 : 900, water ? 0.22 : 0.07, 0.8)
    if (st.mode !== 'walk') return
    const [n] = TUNE[ni]
    ting(n + (st.s > LAND ? 0 : 0), 0, 0.19)
    if (ni % 2 == 0 || BASS[ni] !== BASS[max(0, ni - 1)]) ting(BASS[ni] + 12, 0, 0.07, 2.8)
    ni = (ni + 1) % TUNE.length
  }
  function song() {
    hush()
    let t = 0.15
    TUNE.forEach(([n, l], i) => {
      ting(n + 12, t, 0.09, 2.4)
      ting(n, t, 0.1, 2.4)
      if (!i || BASS[i] !== BASS[i - 1]) for (const k of [0, 7, 12, 16]) ting(BASS[i] + k, t + k * 0.004, 0.045, 3)
      t += l * 0.52
    })
    return t
  }
  $('snd').onclick = () => {
    audio()
    mute = !mute
    clip.muted = mute
    $('snd').textContent = mute ? 'Sound off' : 'Sound on'
    $('snd').setAttribute('aria-pressed', !mute)
    out?.gain.linearRampToValueAtTime(mute ? 0 : 0.8, ac.currentTime + 0.2)
  }

  /* ---- actors ---- */
  let D, K
  const st = {
    mode: 'load',
    s: 0,
    v: 0,
    push: 0,
    hold: 0,
    t: 0,
    mt: 0,
    night: -6,
    dawn: -6,
    dark: 0,
    yaw: 0,
    idle: 0,
    w: { sleep: 1 },
    kw: { idle: 1 },
    face: 1,
    gasp: 0,
    wave: 0,
    stretch: 0,
    seat: 1,
    hug: 0,
    run: 0,
  }
  const say = (id, t) => {
    if ($(id).textContent !== t) $(id).textContent = t
  }
  const show = (...on) => {
    for (const e of root.querySelectorAll('[data-in]')) e.classList.toggle('on', on.includes(e.id))
  }
  function mode(m) {
    st.mode = m
    st.mt = 0
    root.dataset.mode = m
    $('hud').classList.toggle('on', ['walk', 'cake'].includes(m))
    beats[m]?.()
  }
  const beats = {
    lock() {
      Object.assign(st, { s: 0, v: 0, night: -6, dawn: -6, dark: 0, hug: 0, yaw: 0, w: { sleep: 1 }, seat: 1 })
      say('msg', '')
      if (inside) {
        show('back')
        $('b-end').hidden = !walked()
      } else show('gate')
      W.beat.uA.value = 0
    },
    wake() {
      show()
      st.dawn = 0
      hush()
      audio()
      ;[60, 64, 67, 72, 76].forEach((n, i) => ting(n + 12, 0.5 + i * 0.16, 0.09, 3))
    },
    walk() {
      show('hint')
      st.dawn = st.night = 0
      st.seat = 0
      st.dark = 0
      st.hug = 0
      hintAt = 0
      for (const c of W.candles) {
        c.lit = false
      }
    },
    cake() {
      show()
      st.v = 0
      W.candles.forEach((c, i) => {
        c.life = 1
        later(
          () => {
            if (st.mode === 'cake') {
              c.lit = true
              ting(79 + [0, 4, 7, 12, 16][i], 0, 0.07)
              puff(0.25, 2600, 0.05)
            }
          },
          900 + i * 260,
        )
      })
      later(() => {
        if (st.mode === 'cake') {
          st.songEnd = st.t + song()
          show('wish')
        }
      }, 2500)
    },
    dark() {
      show()
      hush()
      stopMic()
      st.v = 0
      W.beat.uP.value = 0
      ;[
        [48, 0],
        [55, 0.3],
        [60, 0.6],
        [64, 1.4],
        [67, 2.2],
        [71, 3],
        [74, 3.8],
      ].forEach(([n, t]) => ting(n + 12, 1 + t, 0.08, 4))
    },
    hug() {
      show()
      ;[53, 60, 65, 69, 72, 76].forEach((n, i) => ting(n + (i > 2 ? 12 : 0), 0.2 + i * 0.09, 0.08, 5))
    },
    note() {
      if (!data.letter.trim()) return mode('keep')
      show('note')
      $('note').scrollTop = 0
      $('note').focus({ preventScroll: true })
    },
    keep() {
      show('keep')
      try {
        localStorage.setItem('danky-walked', '1')
      } catch {}
    },
    write() {
      show('write')
      $('wtext').focus({ preventScroll: true })
    },
  }

  /* ---- lock ---- */
  let inside = opts.inside,
    asking = false
  const walked = () => {
    try {
      return localStorage.getItem('danky-walked') === '1'
    } catch {
      return false
    }
  }
  $('pw').oninput = () => {
    audio()
    say('msg', '')
    const n = $('pw').value.length
    if (D) {
      D.twitch = 1
      D.face.lid = 0.93
    }
    ting([72, 74, 76, 79, 81, 84][n % 6], 0, 0.09)
    st.dawn = -6 + min(n, 5) * 0.34
  }
  const day = (ms) => {
    const d = new Date(ms),
      o = { day: 'numeric', month: 'long' }
    if (d.getHours() || d.getMinutes()) Object.assign(o, { hour: 'numeric', minute: '2-digit' })
    return d.toLocaleString('en-GB', o)
  }
  $('gate').onsubmit = async (e) => {
    e.preventDefault()
    audio()
    const v = $('pw').value
    if (!v.trim() || st.mode !== 'lock' || !D || asking) return
    asking = true
    $('go').disabled = true
    say('msg', 'He’s listening…')
    const r = await opts.unlock(v)
    if (dead) return
    asking = false
    $('go').disabled = false
    if (r.ok) {
      inside = true
      $('pw').blur()
      $('pw').value = ''
      say('msg', '')
      fetchAll()
      mode('wake')
      return
    }
    st.dawn = -6
    if (r.openAt) {
      say('msg', 'That’s the word! But he’s asleep until ' + day(r.openAt) + '. Come back then.')
      st.peek = 2.4
      D.twitch = 1
      ting(76, 0, 0.1)
      ting(72, 0.18, 0.1)
      $('pw').value = ''
      return
    }
    if (r.wrong) {
      D.shake = 1
      D.face.lid = 0.55
      st.peek = 1.4
      puff(0.2, 180, 0.25)
      $('pw').value = ''
      say('msg', 'He shakes his head. Try again.')
      return
    }
    say('msg', r.slow ? 'Too many guesses. Give him 15 minutes to settle.' : 'He couldn’t hear you. Check your connection and try again.')
  }
  $('b-wake').onclick = () => {
    if (!D) return
    audio()
    fetchAll()
    mode('wake')
  }
  $('b-end').onclick = () => {
    if (!D || !K) return
    audio()
    fetchAll()
    toEnd()
  }
  function toEnd() {
    st.s = END
    st.hug = 1
    st.v = 0
    st.night = st.dawn = 0
    st.seat = 0
    st.dark = 0.75
    pu.uFade.value = 0
    rig.set = 0
    mode('keep')
    D.still()
    K?.still()
  }

  /* ---- what Haziq put in ---- */
  let data = { letter: '', items: [] },
    order = [],
    asked = null,
    full = null
  const smalls = []
  function fetchAll() {
    return (asked ??= (async () => {
      for (let i = 0; ; i++) {
        try {
          const d = await opts.load()
          if (!dead) await hang(d)
          return
        } catch (e) {
          if (dead) return
          if (i > 5) {
            asked = null
            say('hint', 'The photos couldn’t load. Refresh to try again.')
            return
          }
          await new Promise((r) => later(r, 1200 * (i + 1)))
        }
      }
    })())
  }
  const picture = async (u) => {
    const im = new Image()
    im.decoding = 'async'
    im.src = u
    await im.decode()
    return im
  }
  const asTex = (im) => {
    const t = new THREE.Texture(im)
    t.userData.ar = im.naturalWidth / im.naturalHeight
    t.needsUpdate = true
    return t
  }
  async function hang(d) {
    data = d
    $('ltext').textContent = d.letter
    for (const b of root.querySelectorAll('[data-if=letter]')) b.hidden = !d.letter.trim()
    for (const b of root.querySelectorAll('[data-if=photos]')) b.hidden = !d.items.length
    await document.fonts?.load('40px ' + HAND, 'Danky').catch(() => {})
    if (dead) return
    order = places(d.items.length, W.bridge).map((q) =>
      q.on === 'line'
        ? W.prints[q.i]
        : q.on === 'bridge'
          ? W.prints[4 + q.i]
          : W.addFloat(mix(W.bridgeZ(0), W.bridgeZ(W.bridge - 1), q.at), q.i % 2 ? 1 : -1),
    )
    order.forEach((p, i) => {
      const it = d.items[i]
      p.item = i
      W.shape(p, it.w / it.h)
      W.setBack(p, it.back)
    })
    let next = 0
    await Promise.all(
      [0, 1, 2].map(async () => {
        while (next < order.length && !dead) {
          const i = next++
          for (let k = 0; k < 3; k++)
            try {
              const t = asTex(await picture(opts.url(d.items[i].id, true)))
              if (dead) return
              smalls[i] = t
              if (view !== i || !full) W.setPic(order[i], t)
              break
            } catch {
              await new Promise((r) => later(r, 800 * (k + 1)))
            }
        }
      }),
    )
  }
  /* the scene uses small versions; the one in his hand gets the full file */
  let ticket = 0
  async function sharpen(i) {
    const my = ++ticket,
      it = data.items[i],
      p = order[i],
      ok = () => !dead && my === ticket
    try {
      if (it.kind === 'photo') {
        const t = asTex(await picture(opts.url(it.id)))
        if (!ok()) return t.dispose()
        full = t
        W.setPic(p, t)
        return
      }
      say('vcap', label(i) + ' · loading the clip')
      const r = await fetch(opts.url(it.id))
      if (!r.ok) throw 0
      const u = URL.createObjectURL(await r.blob())
      if (!ok()) return URL.revokeObjectURL(u)
      clip.src = u
      clip.dataset.url = u
      clip.muted = mute
      await new Promise((a, b) => {
        clip.onloadeddata = a
        clip.onerror = b
      })
      if (!ok()) return
      hush()
      await clip.play().catch(() => {
        clip.muted = true
        return clip.play()
      })
      if (!ok()) return clip.pause()
      const t = new THREE.VideoTexture(clip)
      t.userData.ar = clip.videoWidth / clip.videoHeight
      full = t
      W.setPic(p, t)
      out?.gain.linearRampToValueAtTime(mute ? 0 : 0.16, ac.currentTime + 0.4)
      say('vcap', label(i))
    } catch {
      if (ok() && it.kind === 'video') say('vcap', label(i) + ' · this clip won’t play here')
    }
  }
  function soften(i) {
    ticket++
    if (order[i] && smalls[i]) W.setPic(order[i], smalls[i])
    full?.dispose()
    full = null
    if (clip.dataset.url) {
      clip.onerror = clip.onloadeddata = null
      clip.pause()
      URL.revokeObjectURL(clip.dataset.url)
      clip.removeAttribute('src')
      delete clip.dataset.url
      if (out) out.gain.linearRampToValueAtTime(mute ? 0 : 0.8, ac.currentTime + 0.6)
    }
  }

  /* ---- moving ---- */
  let ptr = { x: 0, y: 0 },
    down = null,
    hintAt = 0,
    view = -1,
    flip = 0,
    flipT = 0
  const orbit = { x: 0, y: 0, tx: 0, ty: 0 }
  const can = () => st.mode === 'walk' && view < 0
  listen(canvas, 'pointerdown', (e) => {
    audio()
    canvas.setPointerCapture?.(e.pointerId)
    if (document.activeElement instanceof HTMLElement && root.contains(document.activeElement)) document.activeElement.blur()
    down = { x: e.clientX, y: e.clientY, t: performance.now(), m: 0, x0: e.clientX, lx: e.clientX, ly: e.clientY }
  })
  listen(window, 'pointermove', (e) => {
    ptr = { x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2 }
    if (!down) return
    const dx = e.clientX - down.lx,
      dy = e.clientY - down.ly
    down.m += abs(dx) + abs(dy)
    down.lx = e.clientX
    down.ly = e.clientY
    if (can()) {
      st.push -= dy * 0.016
      orbit.tx = clamp(orbit.tx - dx * 0.005, -1.2, 1.2)
    }
  })
  const up = (e) => {
    if (!down) return
    const tap = down.m < 9 && performance.now() - down.t < 320,
      was = down
    down = null
    if (e.type !== 'pointerup') return
    if (tap) tapAt(e.clientX, e.clientY)
    else if (view >= 0 && abs(e.clientX - was.x0) > 50) look(nextUp(e.clientX < was.x0 ? 1 : -1))
  }
  listen(window, 'pointerup', up)
  listen(window, 'pointercancel', up)
  listen(
    window,
    'wheel',
    (e) => {
      if (e.target.closest?.('.panel')) return
      if (can()) st.push += clamp(e.deltaY * (e.deltaMode ? 18 : 1), -160, 160) * 0.0052
    },
    { passive: true },
  )
  const keys = {}
  listen(window, 'keydown', (e) => {
    if (e.key === 'Escape') {
      if (view >= 0) look(-1)
      else if (st.mode === 'write') mode('keep')
      return
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return
    if (/INPUT|TEXTAREA|BUTTON/.test(e.target.tagName) && !(e.target.tagName === 'BUTTON' && /Arrow/.test(e.key))) return
    if (view >= 0) {
      if (e.key === 'ArrowRight') look(nextUp(1))
      if (e.key === 'ArrowLeft') look(nextUp(-1))
      return
    }
    keys[e.key] = 1
    if ([' ', 'ArrowUp', 'ArrowDown'].includes(e.key)) e.preventDefault()
  })
  listen(window, 'keyup', (e) => delete keys[e.key])
  listen(window, 'blur', () => {
    for (const k in keys) delete keys[k]
    down = null
  })
  const ray = new THREE.Raycaster()
  function tapAt(x, y) {
    ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), cam)
    if (view >= 0) {
      if (ray.intersectObject(order[view].g, true).length) flipIt()
      else look(-1)
      return
    }
    if (st.mode === 'cake') {
      const h = ray.intersectObjects(W.candles.map((c) => c.hit))[0]
      if (h) {
        const c = W.candles.find((c) => c.hit === h.object)
        if (c.lit) {
          c.lit = false
          puff(0.3, 1400, 0.18)
          check()
        }
      }
      return
    }
    if (st.mode === 'walk' || st.mode === 'keep') {
      const h = ray.intersectObjects(
        order.filter((p) => p.g.visible).map((p) => p.g),
        true,
      )[0]
      if (h && h.distance < 26) {
        look(W.prints[h.object.userData.print].item)
        return
      }
      const p = D.root.position
        .clone()
        .add(V(0, 1, 0))
        .project(cam)
      if (Math.hypot((p.x - ((x / innerWidth) * 2 - 1)) * cam.aspect, p.y - (1 - (y / innerHeight) * 2)) < 0.42 && p.z < 1) {
        st.wave = 2.2
        D.twitch = 1
        ting(84, 0, 0.08)
        ting(88, 0.09, 0.08)
      }
    }
  }
  const nextUp = (d) => (view + d + order.length) % order.length,
    label = (i) => (data.items[i].kind === 'video' ? 'Clip ' : 'Photo ') + (i + 1) + ' of ' + order.length
  let from = null
  function look(i) {
    if (i === view || i >= order.length) return
    if (view >= 0) soften(view)
    const first = view < 0
    view = i
    flip = 0
    say('vsay', '')
    root.classList.toggle('viewing', i >= 0)
    $('viewer').classList.toggle('on', i >= 0)
    if (i < 0) {
      from?.focus?.({ preventScroll: true })
      from = null
      return
    }
    if (first) {
      from = document.activeElement
      $('vclose').focus({ preventScroll: true })
    }
    puff(0.18, 2400, 0.1)
    say('vcap', label(i))
    say('vflip', 'Turn over')
    $('vflip').hidden = !data.items[i].back.trim()
    $('vprev').hidden = $('vnext').hidden = order.length < 2
    sharpen(i)
  }
  function flipIt() {
    if ($('vflip').hidden) return
    flip ^= 1
    puff(0.2, 1800, 0.12)
    say('vflip', flip ? 'See the picture' : 'Turn over')
    say('vsay', flip ? 'On the back: ' + data.items[view].back : '')
  }
  $('vflip').onclick = flipIt
  $('vprev').onclick = () => look(nextUp(-1))
  $('vnext').onclick = () => look(nextUp(1))
  $('vclose').onclick = () => look(-1)
  /* ---- candles ---- */
  let blow = 0,
    mic = null
  const B = $('blow')
  B.onpointerdown = (e) => {
    B.setPointerCapture(e.pointerId)
    audio()
    blow = 1
  }
  B.onpointerup = B.onpointercancel = () => {
    blow = 0
  }
  B.oncontextmenu = (e) => e.preventDefault()
  B.onkeydown = (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      audio()
      blow = 1
    }
  }
  B.onkeyup = B.onblur = () => {
    blow = 0
  }
  $('mic').onclick = async () => {
    audio()
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false } }),
        a = ac.createAnalyser()
      a.fftSize = 512
      ac.createMediaStreamSource(s).connect(a)
      if (dead || st.mode !== 'cake') {
        s.getTracks().forEach((t) => t.stop())
        return
      }
      mic = { s, a, b: new Uint8Array(a.frequencyBinCount), v: 0 }
      say('wmsg', 'Listening. Blow at your phone.')
    } catch {
      say('wmsg', 'The mic is not available here. Hold the button instead.')
    }
  }
  function stopMic() {
    mic?.s.getTracks().forEach((t) => t.stop())
    mic = null
  }
  function check() {
    if (st.mode === 'cake' && W.candles.every((c) => !c.lit) && W.candles.some((c) => c.life < 1 || c.a > 0.01)) {
      later(() => {
        if (st.mode === 'cake') mode('dark')
      }, 900)
    }
  }

  /* ---- camera: a path of shots, blended with a smooth spline, then followed on springs ---- */
  //        s   az     el   dist height lead fov aperture
  const SHOTS = [
    [0, -0.42, 0.07, 4.9, 0.95, 0, 28, 1],
    [7, -0.62, 0.09, 5.4, 1.0, 0.2, 28, 1],
    [13, -1.22, 0.07, 5.6, 1.15, 0.3, 29, 1],
    [19, -1.35, 0.1, 5.6, 1.15, 0, 29, 1],
    [25, -2.35, 0.2, 7.6, 1.0, 1, 30, 0.8],
    [33, -2.95, 0.26, 9.2, 1.0, 2.5, 32, 0.7],
    [41, -3.2, 0.13, 6.2, 1.3, 3.5, 34, 0.7],
    [48, -2.55, 0.46, 8.6, 0.4, 2.6, 34, 0.7],
    [57, -1.75, 0.2, 7.6, 0.9, 0.8, 30, 1],
    [66, -2.42, 0.075, 7.0, 1.15, 1.2, 27, 1],
    [76, -2.8, 0.13, 7.0, 1.2, 2.2, 30, 1],
    [85, -3.2, 0.17, 7.8, 1.1, 2.6, 32, 0.9],
    [95, -2.85, 0.09, 6.8, 1.05, 1.8, 30, 1],
    [104, -2.3, 0.08, 6.2, 1.05, 1.1, 30, 1],
    [END, -1.86, 0.1, 5.4, 1.02, 1.15, 29, 1],
  ]
  const shot = (s) => {
    let i = 0
    while (i < SHOTS.length - 2 && s > SHOTS[i + 1][0]) i++
    const p = (k) => SHOTS[clamp(k, 0, SHOTS.length - 1)],
      a = p(i - 1),
      b = p(i),
      c = p(i + 1),
      d = p(i + 2),
      h = c[0] - b[0],
      t = clamp((s - b[0]) / h)
    return b.map((_, k) => {
      const m0 = ((c[k] - a[k]) / max(c[0] - a[0], 1e-3)) * h,
        m1 = ((d[k] - b[k]) / max(d[0] - b[0], 1e-3)) * h,
        t2 = t * t,
        t3 = t2 * t
      return (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * c[k] + (t3 - t2) * m1
    })
  }
  const rig = { az: -0.3, el: 0.08, d: 3.6, t: V(0, 0.7, 0), fov: 28, ap: 1, p: V(), set: 0 },
    look3 = V()
  function camera(dt, snap) {
    const s = st.s,
      pt = cam.aspect < 1 ? mix(1.0, 1.62, clamp((1 - cam.aspect) / 0.55)) : 1
    let [, az, el, d, h, lead, fov, ap] = shot(s)
    lead *= cam.aspect < 1 ? 0.3 : 1
    const T = D.root.position.clone()
    T.x = pathX(s + lead * 0.6)
    T.z = s + lead
    T.y = h
    d *= cam.aspect < 1 ? mix(1, 1.28, clamp((1 - cam.aspect) / 0.55)) : 1
    let k = 2.6
    if (st.mode === 'load' || st.mode === 'lock') {
      az = 0.42
      el = 0.1
      d = 3.5 * pt
      T.set(0, cam.aspect < 1 ? 0.42 : 0.62, 0)
      if (cam.aspect >= 1) T.x += -0.0
      fov = 28
      k = 2
    } else if (st.mode === 'wake') {
      const q = ss(0.8, 3.6, st.mt)
      az = mix(0.42, az, q * 0.7)
      d = mix(3.4 * pt, d, q * 0.8)
      T.set(0, mix(0.62, h, q), 0)
      k = 1.5
    }
    if (st.mode === 'cake') {
      T.set(0, 0.98, LEN - 1.12)
      az = cam.aspect < 1 ? -2.4 : -1.73
      d = cam.aspect < 1 ? 9.2 : 4.3
      el = 0.12
      if (blow || st.mt > 99) d *= 0.9
      k = 1.3
    }
    if (st.mode === 'dark') {
      const q = ss(1.2, 4.5, st.mt) * (1 - ss(6.5, 9.5, st.mt))
      T.set(0, mix(1.1, cam.aspect < 1 ? 4 : 3.5, q), mix(LEN - 1.1, LEN, q))
      az = mix(cam.aspect < 1 ? -2.4 : -1.73, -PI, q)
      d = mix(4.6, 6, q) * pt
      el = mix(0.1, -0.25, q)
      fov = mix(29, cam.aspect < 1 ? 54 : 42, q)
      k = 1.1
    }
    if (['hug', 'note', 'keep', 'write'].includes(st.mode)) {
      const a = st.mt * (RM ? 0 : 0.035)
      T.set(0, 1.12, LEN - 3.1)
      az = (st.mode === 'hug' ? mix(-1.75, -4.4, ss(2.2, 10.5, st.mt)) : -4.4) + sin(a * 1.6) * (st.mode === 'hug' ? 0 : 0.3)
      el = 0.07
      d = (st.mode === 'hug' ? mix(4.6, 3.5, ss(0, 6, st.mt)) : 4.3) * (cam.aspect < 1 ? 1.7 : 1)
      if ((st.mode === 'note' || st.mode === 'write') && cam.aspect >= 1) T.add(V(-cos(az), 0, sin(az)).multiplyScalar(-d * 0.2))
      if (cam.aspect < 1 && st.mode !== 'hug') T.y -= d * 0.115
      if (st.mode === 'keep' || st.mode === 'write') {
        d *= 1.25
        // on a wide screen, lift them clear of the buttons
        T.y += cam.aspect < 1 ? 0.35 : st.mode === 'keep' ? -0.45 : 0.1
      }
      k = 0.9
    }
    orbit.x = damp(orbit.x, orbit.tx, 5, dt)
    if (!down) orbit.tx = damp(orbit.tx, 0, 0.5, dt)
    orbit.y = damp(orbit.y, ptr.y, 2.5, dt)
    const px = (orbit.mx = damp(orbit.mx || 0, TOUCH ? 0 : ptr.x, 2.5, dt))
    az += orbit.x - px * 0.07 * (RM ? 0 : 1)
    el += -orbit.y * 0.02 * (TOUCH ? 0 : 1)
    const f = (x) => (snap ? 1 : 1 - exp(-x * dt))
    rig.az += (az - rig.az) * f(k)
    rig.el += (el - rig.el) * f(k)
    rig.d += (d - rig.d) * f(k)
    rig.t.x += (T.x - rig.t.x) * f(k * 1.8)
    rig.t.y += (T.y - rig.t.y) * f(k * 1.3)
    rig.t.z += (T.z - rig.t.z) * f(k * 2.4)
    rig.fov += (fov - rig.fov) * f(k)
    rig.ap += (ap - rig.ap) * f(k)
    const br = RM ? 0 : 1,
      t = st.t
    cam.position
      .set(rig.t.x + sin(rig.az) * cos(rig.el) * rig.d, max(0.16, rig.t.y + sin(rig.el) * rig.d), rig.t.z + cos(rig.az) * cos(rig.el) * rig.d)
      .add(V(sin(t * 0.43) * 0.03 * br, sin(t * 0.61 + 1) * 0.022 * br, 0))
    look3.copy(rig.t)
    cam.lookAt(look3)
    cam.rotateZ(sin(t * 0.31) * 0.003 * br)
    cam.fov = rig.fov
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld(true)
  }

  /* ---- one frame of story ---- */
  const wt = (o, to, dt, k = 7) => {
    for (const n in to) o[n] ??= 0
    for (const n in o) o[n] = damp(o[n], to[n] || 0, k, dt)
  }
  let lastStep = 0,
    hop = 0
  function tick(dt) {
    st.t += dt
    st.mt += dt
    const t = st.t
    air.uT.value = t
    air.uWind.value = 1
    /* speed: pushes are impulses, holding leans on it, friction does the rest */
    if (can()) {
      const h = down && performance.now() - down.t > 170 && down.m < 60 ? 1 : 0,
        key = (keys.ArrowUp || keys[' '] || keys.ArrowRight || keys.w ? 1 : 0) - (keys.ArrowDown || keys.ArrowLeft || keys.s ? 1 : 0)
      st.hold = h || key
      st.v += st.push
      st.push = 0
      if (st.hold) st.v += (st.hold * mix(1.5, 4.4, ss(0.4, 2.8, (st.held = (st.held || 0) + dt))) - st.v) * (1 - exp(-2.4 * dt))
      else {
        st.held = 0
        st.v *= exp(-1.25 * dt)
      }
      st.v = clamp(st.v, -3.2, 5)
    } else {
      st.push = 0
      st.v *= exp(-5 * dt)
      st.hold = 0
    }
    if (st.mode === 'walk') {
      const stop = K ? END : LAND - 3,
        slow = ss(0, 5, stop - st.s)
      st.v = min(st.v, mix(0.75, 5, slow))
      st.s = clamp(st.s + st.v * dt, 0.0, stop)
      if (st.s <= 0 && st.v < 0) st.v = 0
      if (st.s > END - 0.04) mode('cake')
    }
    const s = st.s,
      sp = abs(st.v),
      mv = ss(0.08, 0.5, sp),
      run = ss(1.7, 3.5, sp),
      dir = st.v < -0.1 ? -1 : 1
    st.run = damp(st.run, run, 6, dt)
    st.dawn > st.night
      ? (st.night = min(st.dawn, st.night + dt * (st.mode === 'wake' ? mix(0.5, 2.4, ss(0, 2, st.mt)) : 0.8)))
      : (st.night = max(st.dawn, st.night - dt * 3))
    st.dark = damp(
      st.dark,
      ['dark', 'hug', 'note', 'keep', 'write'].includes(st.mode) ? (['keep', 'write'].includes(st.mode) ? 0.75 : 1) : 0,
      1.4,
      dt,
    )
    setTime(s > 0.3 ? s : st.night, L, st.dark)

    /* Danky */
    D.run = st.run
    D.ph += (st.v * dt * 2 * PI) / mix(1.36, 2.9, st.run)
    const sn = Math.floor(D.ph / PI + 0.06)
    if (sn !== lastStep) {
      lastStep = sn
      if (sp > 0.25) step()
    }
    st.idle = sp < 0.15 ? st.idle + dt : 0
    let to = {},
      lookP = cam.position.clone(),
      turn = 0,
      seat = 0
    const F = D.face
    Object.assign(F, { lid: 0, happy: 0, wide: 0, brow: 0.55, smile: 0.45, puff: 0 })
    D.wag = 0.35
    D.earT = 0
    const near = ss(90, 104, s)
    if (st.mode === 'load' || st.mode === 'lock') {
      to = { sleep: 1 }
      seat = 1
      st.peek = max(0, (st.peek || 0) - dt)
      F.lid = st.peek > 0 ? 0.5 : $('pw').value ? 0.93 : 1
      F.smile = 0.15
      D.wag = 0.03
      lookP = st.peek > 0 ? lookP : null
    } else if (st.mode === 'wake') {
      const m = st.mt
      seat = 1 - ss(1.3, 2.3, m)
      to = m < 1.4 ? { sleep: 1 } : m < 3.3 ? { cheer: 1 } : m < 5.2 ? { wave: 1 } : { idle: 1 }
      F.lid = m < 0.55 ? 1 : m < 1.0 ? 0.45 : m < 1.15 ? 1 : m < 2.6 ? 0.15 : 0
      if (m > 1.5 && m < 3.1) F.lid = 1
      F.wide = m > 3.1 ? 0.3 : 0
      F.happy = m > 3.8 && m < 5 ? 1 : 0
      F.smile = m > 3.2 ? 0.9 : 0.2
      D.wag = m > 3.2 ? 0.75 : 0.1
      turn = 0.9
      if (m > 0.4 && m < 0.6) D.twitch = 1
      if (m > 5.2) mode('walk')
    } else if (st.mode === 'walk') {
      st.wave = max(0, st.wave - dt)
      st.gasp = max(0, st.gasp - dt)
      if (st.idle > 6 && st.idle < 6 + dt * 1.5) st.wave = 2
      const ex = st.gasp > 0 ? 1 : 0
      to = { gait: mv, idle: (1 - mv) * (st.wave > 0 || ex ? 0 : 1), wave: (1 - mv) * (st.wave > 0 && !ex ? 1 : 0), gasp: (1 - mv) * ex }
      turn = (1 - mv) * (s > END - 6 ? 0 : 0.85)
      F.smile = mix(0.4, 0.95, max(st.run, near))
      F.happy = st.wave > 0.3 && st.wave < 1.9 ? 1 : 0
      F.wide = ex ? 1 : near * 0.35
      F.brow = ex ? 1 : 0.55
      D.wag = mix(mix(0.35, 0.6, st.run), 1, near) + (st.wave > 0 ? 0.3 : 0)
      D.earT = ex ? 1 : st.run * -0.6
      if (mv > 0.5) {
        const p = W.prints.find((p) => (p.hang ? abs(p.hang.z - s - 0.8) < 1.6 : false))
        if (p) lookP = p.g.position.clone()
        else if (s > LAND - 8 && K) lookP = K.b.Head.getWorldPosition(V())
        else lookP = V(pathX(s + 4) + sin(t * 0.5) * 0.8, 1.35 + sin(t * 0.37) * 0.3, s + 4 * dir)
      } else if (ex && W.lastUp) lookP = W.lastUp.g.position.clone()
      else if (s > END - 5 && K) lookP = K.b.Head.getWorldPosition(V())
    } else if (st.mode === 'cake') {
      const bl = blow || mic?.v > 0.4
      to = bl ? { blow: 1 } : st.mt < 2.4 ? { gasp: 1 } : { idle: 1 }
      F.wide = st.mt < 2.6 ? 1 : 0.25
      F.smile = 0.95
      F.puff = bl ? 1 : 0
      F.happy = st.mt > 3.2 && !bl ? ss(0.0, 0.3, sin(st.mt * 0.9)) : 0
      D.wag = 1
      lookP = bl || sin(st.mt * 0.7) < 0.2 ? W.cake.position.clone().add(V(0, 0.35, 0)) : K ? K.b.Head.getWorldPosition(V()) : null
      if (bl) F.lid = 0.35
    } else if (st.mode === 'dark') {
      const m = st.mt
      to = { idle: 1 }
      lookP = m < 7 ? V(-6, 34, LEN + 60) : K ? K.b.Head.getWorldPosition(V()) : null
      F.wide = m < 6 ? 0.9 : 0
      F.smile = 0.6
      D.wag = 0.25
      if (m > 9) mode('hug')
    } else {
      to = st.hug > 0.02 ? { hug: st.hug, gait: max(0, 1 - st.hug * 1.6) * 0.0, idle: 1 - st.hug } : { idle: 1 }
      F.happy = st.hug > 0.45 ? 1 : 0
      F.smile = 1
      D.wag = mix(0.5, 1, 0.5 + 0.5 * sin(t * 0.5))
      lookP = st.hug > 0.4 || !K ? null : K.b.Head.getWorldPosition(V())
      if (st.mode === 'hug' && st.mt > 11.5) mode('note')
    }
    /* where he stands */
    const hug = ['hug', 'note', 'keep', 'write'].includes(st.mode),
      m = st.mt,
      wk = hug ? ss(0, 2.6, st.mode === 'hug' ? m : 99) : 0,
      hx = 0,
      hz = LEN - 3.1
    st.hug = damp(st.hug, hug && (st.mode !== 'hug' || m > 2.5) ? 1 : 0, 2.6, dt)
    const wb = st.mode === 'hug' ? sin(clamp(m / 2.6) * PI) : 0
    if (wb > 0.01) {
      D.ph -= dt * 5
      to = { gait: clamp(wb * 2), idle: 1 - clamp(wb * 2), hug: st.hug }
    }
    const P = D.root.position,
      gap = 0.24,
      face = st.mode === 'lock' || st.mode === 'load' ? 0.3 : 0
    let x = pathX(s),
      z = s
    if (hug) {
      x = 0
      z = mix(END, hz - gap * 0.5, wk)
    }
    let yw = Math.atan2(pathX(s + 0.6 * dir) - pathX(s), 0.6) * (dir > 0 ? 1 : -1) + (dir < 0 ? PI : 0) + face
    if (hug) yw = 0
    if (turn) {
      const c = Math.atan2(cam.position.x - x, cam.position.z - z)
      let q = c - yw
      q = Math.atan2(sin(q), cos(q))
      yw += q * turn
    }
    let q = yw - st.yaw
    q = Math.atan2(sin(q), cos(q))
    st.yaw += q * (1 - exp(-(mv > 0.5 ? 7 : 3.4) * dt))
    P.x = x
    P.z = z
    D.root.rotation.set(0, st.yaw, 0)
    const fl = W.floor(z)
    D.ground = damp(D.ground, fl, 18, dt)
    wt(st.w, to, dt, st.mode === 'wake' ? 4.5 : 8)
    st.seat = damp(st.seat, seat, 4.5, dt)
    D.pose(st.w, dt)
    D.root.rotation.z = clamp(-q * 0.12 * mv, -0.12, 0.12)
    D.land(st.seat, st.run * 0.075 * abs(sin(D.ph + 0.35)) ** 1.2 * mv + (st.mode === 'cake' && m > 0.4 && m < 2.2 ? abs(sin(m * 9)) * 0.09 : 0))
    if (lookP) D.lookAt(lookP, st.mode === 'walk' && mv > 0.5 ? 0.55 : 1)
    else D.lookAt(null)
    D.live(dt)
    W.foot.value.set(P.x, 0, P.z)

    /* Cypher */
    if (K) {
      K.root.visible = s > 58
      if (K.root.visible) {
        let kt = { idle: 1 }
        const f = K.face
        Object.assign(f, { lid: 0, happy: 0, wide: 0, smile: 0.2 })
        K.wag = 0.25
        let kl = D.b.Head.getWorldPosition(V())
        if (st.mode === 'walk' && s > LAND + 4 && s < END - 3.5) {
          kt = { wave: 1 }
          f.smile = 0.7
          K.wag = 0.7
        }
        if (st.mode === 'cake') {
          K.wag = 0.6
          f.smile = 0.7
          if (blow || st.mt < 1.5) kl = W.cake.position.clone()
        }
        if (st.mode === 'dark') {
          kl = st.mt < 6 ? V(-4, 34, LEN + 60) : kl
          if (st.mt > 7.4) kt = { open: 1 }
        }
        if (hug) {
          kt = st.hug > 0.02 ? { hug: st.hug, open: 1 - st.hug } : { open: 1 }
          f.happy = st.hug > 0.5 ? 1 : 0
          f.smile = 0.9
          K.wag = 0.8
          if (st.hug > 0.4) kl = null
        }
        const kx = hug ? -1.05 * sin(PI * clamp(wk * 1.12)) * (wk < 0.893 ? 1 : 0) : 0,
          kz = hug ? mix(LEN, hz + gap * 0.5, wk) : LEN
        K.root.position.x = kx
        K.root.position.z = kz
        K.root.rotation.y =
          PI + (hug ? 0.75 * cos(PI * clamp(wk * 1.12)) * (wk > 0.01 && wk < 0.893 ? 1 : 0) * ss(0, 0.2, wk) * ss(0.893, 0.7, wk) : 0)
        if (wb > 0.01) {
          K.ph += dt * 5.6
          K.run = 0
          kt = { gait: clamp(wb * 1.5) * 0.7, open: 0.5, hug: st.hug }
        }
        wt(st.kw, kt, dt, 6)
        K.pose(st.kw, dt)
        K.ground = 0
        K.land(0)
        kl ? K.lookAt(kl, 0.8) : K.lookAt(null)
        K.live(dt)
      }
    }

    /* the world answers */
    for (const f of W.tick) f(t, dt, st.mode === 'walk' || s > 1 ? s : -9, st.v, st.mode !== 'walk')
    const n = L.night * ss(60, 72, s),
      lit = n * (1 - st.dark)
    W.uNight.value = n * (1 - st.dark * 0.86)
    W.bulbMat.color.set('#ffb25e').multiplyScalar(0.15 + lit * 4.5)
    W.lampGlow.u.uA.value = lit * 1.5
    W.bulbGlow.u.uA.value = lit * 0.95
    W.glowPts.u.uA.value = n * (1 - st.dark * 0.7) * 1.1
    W.deckMat.emissiveIntensity = lit * 0.75
    W.uLit.value = lit
    const wz = max(LAND + 1, min(s, LEN - 1))
    warm[0].position.set(3.4, 3.6, wz + 1.2)
    warm[1].position.set(-3.2, 3.4, wz + 2.2)
    warm.forEach((w) => (w.intensity = lit * 20 * ss(LAND - 8, LAND + 3, s)))
    W.hutGlow.material.color.set('#ffb45e').multiplyScalar(s > 0.3 ? 0.35 : mix(1.5, 0.35, ss(-5, 0, st.night)))
    W.flies.u.uA.value = (s < 8 ? 1 : 0) * (1 - ss(-4, -0.4, s > 0.3 ? 0 : st.night)) * 1.3
    W.beat.uA.value = st.dark
    W.beatMesh.scale.x = W.beatStars.scale.x = cam.aspect < 1 ? 0.42 : 1
    W.beatStars.u.uA.value = st.dark * 1.3
    if (['dark', 'hug', 'note', 'keep', 'write'].includes(st.mode)) W.beat.uP.value = st.mode === 'dark' ? ss(1.8, 6.2, st.mt) : 1
    if (mic) {
      mic.a.getByteFrequencyData(mic.b)
      let a = 0
      for (let i = 1; i < 20; i++) a += mic.b[i]
      mic.v = damp(mic.v, clamp(a / 19 / 150 - 0.35) * 2, 12, dt)
    }
    const bl = blow ? 1 : mic && mic.v > 0.4 ? mic.v : 0
    let any = 0
    if (st.mode === 'cake' && bl) {
      if (!st.wind || t - st.wind > 0.16) {
        st.wind = t
        puff(0.3, 900, 0.13, 0.5, 500)
      }
      W.candles.forEach((c, i) => {
        if (c.lit) {
          c.life -= dt * bl * (0.75 - 0.1 * i)
          if (c.life <= 0) {
            c.lit = false
            puff(0.22, 1700, 0.12)
            check()
          }
        }
      })
    }
    W.candles.forEach((c, i) => {
      c.a = damp(c.a, c.lit ? 1 : 0, c.lit ? 5 : 14, dt)
      c.u.uA.value = c.a * (0.92 + 0.08 * sin(t * 17 + i * 4))
      c.u.uB.value = damp(c.u.uB.value, bl * 1.3, 9, dt)
      c.f.visible = c.a > 0.01
      any += c.a
    })
    W.candleLight.intensity = any * 1.1 * (0.94 + 0.06 * sin(t * 13))
    sun.position.copy(P).addScaledVector(sun.dir, 26)
    sun.target.position.copy(P)
    if (hug || st.mode === 'cake' || st.mode === 'dark') {
      sun.target.position.set(0, 0.5, LEN - 2)
      sun.position.copy(sun.target.position).addScaledVector(sun.dir, 26)
    }
    /* km */
    const km = Math.round(2466 * (1 - ss(2, END - 1.5, s) * 0.0 - clamp((s - 2) / (END - 3.5))))
    say('km', max(0, km).toLocaleString('en'))
    if (st.mode === 'walk') {
      hintAt += dt
      $('hint').classList.toggle('on', (st.idle > 1.6 || s < 2.5) && view < 0)
      say(
        'hint',
        s < 4
          ? TOUCH
            ? 'Press and hold to walk with him'
            : 'Scroll or hold to walk with him'
          : s < 23 && s > 8
            ? 'Tap a photo to pick it up'
            : s > LAND
              ? 'Someone is waiting'
              : 'Keep going',
      )
    }
    if (audio.air && ac) {
      audio.air[0].frequency.value = mix(500, 1100, ss(PIER - 6, PIER + 4, s) * (1 - ss(LAND, LAND + 8, s)))
      audio.air[1].gain.value = mix(0.05, 0.12, ss(PIER - 6, PIER + 4, s) * (1 - ss(LAND, LAND + 8, s))) * (0.8 + 0.2 * sin(t * 0.5))
    }
    camera(dt, !rig.set)
    const snap = !rig.set
    rig.set = 1
    /* a picked-up photo comes to the lens */
    let foc = cam.position.distanceTo(P.clone().add(V(0, 1, 0)))
    flipT = damp(flipT, flip, 7, dt)
    for (const p of W.prints) {
      const on = p === order[view]
      p.hk = damp(p.hk, on ? 1 : 0, on ? 5 : 6, dt)
      p.g.scale.setScalar(1)
      if (p.hk > 0.002) {
        const k = p.hk,
          e = k * k * (3 - 2 * k),
          h = 2 * Math.tan((cam.fov * PI) / 360),
          d0 = max(p.w / (h * cam.aspect * 0.86), p.h / (h * 0.62)),
          d = min(d0, 1.5),
          sc = mix(1, d / d0, e)
        p.g.scale.setScalar(sc)
        const T = V(0, h * d * 0.035, -d).applyMatrix4(cam.matrixWorld),
          qv = cam.quaternion
            .clone()
            .multiply(Q().setFromEuler(new THREE.Euler(-ptr.y * 0.09, ptr.x * 0.12 + PI * flipT, sin(t * 0.8) * 0.006, 'XYZ')))
        p.g.visible = true
        p.g.position.lerp(T, e)
        p.g.position.y += sin(k * PI) * 0.35
        p.g.quaternion.slerp(qv, e)
        W.bendPrint(p, mix(0.1, 0.035, e), t)
        foc = mix(foc, d, e)
        if (on) rig.ap = damp(rig.ap, 2.2, 6, dt)
      }
      const q = p.hk
      p.pic.emissiveIntensity = mix(0.1 + L.night * 0.12, 0.62, q)
      p.pic.color.setScalar(mix(1, 0.38, q))
      p.back.emissiveIntensity = mix(0.05, 0.6, q)
      p.back.color.setScalar(mix(1, 0.38, q))
      p.paper.emissiveIntensity = mix(0, 0.6, q)
      p.paper.color.set('#fbfaf6').multiplyScalar(mix(1, 0.38, q))
    }
    if (st.mode === 'dark') foc = mix(foc, 80, ss(1.5, 4, st.mt) * (1 - ss(6.5, 8.5, st.mt)))
    pu.uFocus.value = snap ? foc : damp(pu.uFocus.value, foc, view >= 0 ? 7 : 4, dt)
    pu.uAp.value = rig.ap * (st.mode === 'dark' ? mix(1, 0.25, ss(1.5, 4, st.mt) * (1 - ss(6.5, 8.5, st.mt))) : 1)
    fill.position
      .copy(cam.position)
      .lerp(P, 0.35)
      .add(V(0, 1.3, 0))
    fill.intensity = mix(0.6, 2.6, s > 0.3 ? L.night : 1 - ss(-6, 0, st.night)) * (s > 0.3 || st.mode !== 'lock' ? 1 : 1.5)
    pu.uEx.value = L.exposure * 1.02
  }

  /* ---- run ---- */
  let last = 0,
    slow = 0,
    fr = 0
  function frame(now) {
    if (dead) return
    raf = requestAnimationFrame(frame)
    const raw = (now - last) / 1000
    last = now
    if (!D || document.hidden) return
    if (opts.debug && window.HALT) return
    const dt = clamp(raw, 0.001, 0.05)
    draw(dt)
    if (++fr > 40) {
      slow = mix(slow, raw, 0.04)
      if (slow > 0.03) {
        if (dpr > 0.8) {
          dpr = max(0.8, dpr * 0.82)
          size()
        } else if (!lite) {
          lite = 1
          for (const q of [D, K])
            q?.shells.forEach((m, i) => {
              if (i % 2) m.removeFromParent()
            })
        }
        slow = 0.016
        fr = 0
      }
    }
  }
  function draw(dt) {
    tick(dt)
    W.uPx.value = (H0 * dpr) / (2 * Math.tan((cam.fov * PI) / 360))
    W.water.uCam.value.copy(cam.position)
    air.uSunV.value.copy(sky.uSun.value).transformDirection(cam.matrixWorldInverse)
    if (!lite || (odd ^= 1)) mirror()
    R.setRenderTarget(rt)
    R.render(S, cam)
    R.setRenderTarget(null)
    R.render(ps, pc)
    pu.uFade.value = damp(pu.uFade.value, 1, 1.6, dt)
  }
  let lite = 0,
    odd = 0
  pu.uFade.value = 0
  $('note-next').onclick = () => mode('keep')
  $('k-again').onclick = () => {
    ni = 0
    st.s = 0
    for (const p of W.prints) p.up = 0
    mode('walk')
    rig.set = 0
    pu.uFade.value = 0
    D.still()
  }
  $('k-photos').onclick = () => look(0)
  $('k-letter').onclick = () => mode('note')
  $('k-write').onclick = () => mode('write')
  $('w-back').onclick = () => mode('keep')
  $('write').onsubmit = async (e) => {
    e.preventDefault()
    const t = $('wtext').value.trim()
    if (!t) return
    $('w-send').disabled = true
    const r = await opts.reply(t)
    if (dead) return
    $('w-send').disabled = false
    if (r === 'sent') $('wtext').value = ''
    say(
      'wrote',
      r === 'sent'
        ? 'Sent. Haziq will read it.'
        : r === 'preview'
          ? 'This works. It isn’t saved, because you’re signed in as Haziq.'
          : 'That didn’t send. Your words are still here, so try again.',
    )
  }

  /* ---- something to keep: a postcard of the hug, then everything in one file ---- */
  async function postcard() {
    const w = 1500,
      h = 1500,
      pic = document.createElement('canvas')
    pic.width = w + 120
    pic.height = h + 330
    const x = pic.getContext('2d')
    await document.fonts?.load('90px ' + HAND, 'Danky').catch(() => {})
    const was = { mode: st.mode, mt: st.mt, hug: st.hug, dpr },
      r0 = { ...rig, t: rig.t.clone() }
    Object.assign(st, { mode: 'hug', mt: 9.6, hug: 1 })
    dpr = 1
    size(w, h)
    rig.set = 0
    for (let i = 0; i < 3; i++) draw(0.016)
    pu.uFade.value = 1
    draw(0.001)
    x.fillStyle = '#fbfaf6'
    x.fillRect(0, 0, pic.width, pic.height)
    x.drawImage(canvas, 60, 60, w, h)
    Object.assign(st, { mode: was.mode, mt: was.mt, hug: was.hug })
    dpr = was.dpr
    size()
    Object.assign(rig, r0)
    draw(0.001)
    x.fillStyle = '#1d3f78'
    x.font = '110px ' + HAND
    x.fillText('Happy birthday, Danky', 84, h + 190)
    x.font = '56px ' + HAND
    x.fillText('2,466 km, and then 0.', 88, h + 268)
    return new Promise((a, b) => pic.toBlob((z) => (z ? a(z) : b()), 'image/jpeg', 0.93))
  }
  let saving = false
  $('k-save').onclick = async () => {
    if (saving) return
    saving = true
    say('kept', 'Packing it up…')
    try {
      await opts.save(await postcard(), data, (i, n) => say('kept', 'Packing ' + i + ' of ' + n + '…'))
      say('kept', 'Saved. It’s yours now.')
    } catch {
      say('kept', 'That didn’t save. Try again on a steady connection.')
    }
    saving = false
  }

  W.onRise = (p) => {
    W.lastUp = p
    if (!st.first && st.mode === 'walk') {
      st.first = 1
      st.gasp = 2.4
      st.v *= 0.15
    }
    puff(0.5, 500, 0.14, 0.6, 1600)
  }
  const bar = (n) => {
    $('bar').style.transform = `scaleX(${n})`
  }
  const cast = async (c, tries = 3) => {
    for (let i = 1; ; i++)
      try {
        return await loadActor(c.files, { ...c.look, shells: c.shells[TOUCH ? 1 : 0] })
      } catch (e) {
        if (dead || i >= tries) throw e
        await new Promise((r) => later(r, 1500 * i))
      }
  }
  const arrive = (a) => {
    if (dead) return
    S.add(a.root)
    R.setRenderTarget(rt)
    R.compile(S, cam)
    R.setRenderTarget(null)
  }
  bar(0.35)
  const cy = cast(CAST.cypher, 6)
  cy.catch(() => {})
  cast(CAST.danky)
    .then((d) => {
      if (dead) return
      D = d
      arrive(d)
      bar(1)
      $('boot').classList.add('off')
      mode('lock')
      if (inside) fetchAll()
      raf = requestAnimationFrame(frame)
      if (opts.debug)
        window.G = {
          tick,
          get D() {
            return D
          },
          get K() {
            return K
          },
          W,
          S,
          cam,
          R,
          draw,
          mode,
          look,
          flipIt,
          rig,
          L,
          pu,
          st,
          toEnd,
          postcard,
          get order() {
            return order
          },
          get view() {
            return view
          },
          END,
        }
      return cy.then((k) => {
        K = k
        arrive(k)
      })
    })
    .catch((e) => {
      if (dead) return
      console.error(e)
      if (!D) say('boot-msg', 'Something didn’t load. Refresh to try again.')
    })

  return () => {
    dead = true
    life.abort()
    cancelAnimationFrame(raf)
    timers.forEach(clearTimeout)
    stopMic()
    if (clip.dataset.url) URL.revokeObjectURL(clip.dataset.url)
    clip.pause()
    clip.removeAttribute('src')
    ac?.close()
    S.traverse((o) => {
      o.geometry?.dispose()
      for (const m of [].concat(o.material || [])) {
        m.map?.dispose()
        m.dispose()
      }
    })
    rt?.dispose()
    mt?.dispose()
    R.dispose()
    R.forceContextLoss()
    canvas.remove()
  }
}
