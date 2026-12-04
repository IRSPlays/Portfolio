// Deeper EAE sheets. Every number here comes from the project READMEs (Asirive-Cortex, Aether legacy notes,
// VectorM, NRPC platform) and is tagged with how it was proven: measured, tested, simulated or designed.

/* ------------------------------------------------------------------ */
/* Cortex V4: architecture, measured numbers, safety, cost, privacy    */
/* ------------------------------------------------------------------ */
export function CortexDeep() {
  return (
    <div className="deep">
      <div className="deep__intro">
        <p className="deep__lede serif rv">V3 proved the idea. V4 is a ground-up rebuild: the whole brain now runs <mark className="hl">on the device</mark>, and calls the cloud only when it isn&apos;t sure.</p>
        <p className="deep__rule mono rv">house rule · every claim is tagged <b className="tag tag--m">measured</b> <b className="tag tag--t">tested</b> <b className="tag tag--s">simulated</b> or <b className="tag tag--d">designed</b>. nothing is called done until it has run.</p>
      </div>

      {/* architecture schematic */}
      <figure className="arch">
        <svg viewBox="0 0 1000 360" role="img" aria-label="Cortex V4 architecture: glasses, compute box, phone and optional cloud">
          <defs>
            <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="currentColor" /></marker>
          </defs>
          {/* links */}
          <path className="arch__link" id="ln1" d="M210 180 H330" pathLength={1} markerEnd="url(#arr)" />
          <path className="arch__link" id="ln2" d="M610 150 H720" pathLength={1} markerEnd="url(#arr)" />
          <path className="arch__link arch__link--opt" id="ln3" d="M610 250 C670 250 680 300 760 300" pathLength={1} markerEnd="url(#arr)" />
          <circle r="5" className="arch__pk"><animateMotion dur="1.6s" repeatCount="indefinite"><mpath href="#ln1" /></animateMotion></circle>
          <circle r="5" className="arch__pk"><animateMotion dur="2.2s" repeatCount="indefinite" begin="0.5s"><mpath href="#ln2" /></animateMotion></circle>
          <circle r="5" className="arch__pk arch__pk--opt"><animateMotion dur="2.8s" repeatCount="indefinite" begin="1s"><mpath href="#ln3" /></animateMotion></circle>

          {/* glasses */}
          <g className="arch__node">
            <rect x="20" y="70" width="190" height="220" rx="6" />
            <text x="34" y="96" className="arch__t">GLASSES</text>
            <text x="34" y="114" className="arch__s">ESP32-S3</text>
            {["8×8 ToF sensor, 15 Hz", "IMU", "OV5640 camera", "2 mics · speaker", "2 vibration motors"].map((t, i) => <text key={t} x="34" y={146 + i * 26} className="arch__i">{t}</text>)}
          </g>
          {/* box */}
          <g className="arch__node arch__node--main">
            <rect x="330" y="40" width="280" height="290" rx="6" />
            <text x="346" y="66" className="arch__t">COMPUTE BOX</text>
            <text x="346" y="84" className="arch__s">on the hip · one USB-C to the glasses</text>
            {[["safety", "own process, own core, no AI, no network"], ["brain", "Cortex-EmbD engine: hears, sees, speaks"], ["nav", "offline Singapore map, buses, MRT"], ["memory", "text only, never pictures"], ["supervisor", "watchdog · signed A/B updates"]].map(([k, v], i) => (
              <g key={k}><rect x="346" y={102 + i * 44} width="248" height="36" rx="3" className={k === "safety" ? "arch__hot" : "arch__cell"} /><text x="358" y={118 + i * 44} className="arch__k">{k}</text><text x="358" y={132 + i * 44} className="arch__v">{v}</text></g>
            ))}
          </g>
          {/* phone */}
          <g className="arch__node">
            <rect x="720" y="70" width="250" height="140" rx="6" />
            <text x="736" y="96" className="arch__t">PHONE</text>
            <text x="736" y="114" className="arch__s">Flutter app</text>
            {["GPS · pairing", "companions (consent only)", "never powers the box"].map((t, i) => <text key={t} x="736" y={146 + i * 24} className="arch__i">{t}</text>)}
          </g>
          {/* cloud */}
          <g className="arch__node arch__node--opt">
            <rect x="760" y="240" width="210" height="100" rx="6" />
            <text x="776" y="266" className="arch__t">CLOUD · OPTIONAL</text>
            <text x="776" y="290" className="arch__i">live bus times (LTA)</text>
            <text x="776" y="312" className="arch__i">second opinion if unsure</text>
          </g>
        </svg>
        <figcaption className="mono">FIG. 04.1 — Cortex V4, one process per failure domain. Anything that keeps you safe never depends on anything to its right.</figcaption>
      </figure>

      {/* the speed story */}
      <div className="deep__grid">
        <section className="speed rv">
          <span className="mono deep__k">the speed problem</span>
          <h3 className="display">A blind user can&apos;t tell a slow device from a broken one.</h3>
          <p>So we wrote our own parallel inference engine, <b>Cortex-EmbD</b> (C++ on llama.cpp and Qualcomm QNN), that sees, listens, thinks and speaks at the same time. One trick, keeping the current view already read into memory, cut the wait for the first word of an answer:</p>
          <div className="speed__bars">
            <div className="speed__row"><span className="mono">before</span><i className="bar bar--slow" style={{ ["--v" as string]: 1 }} /><b className="display" data-count="1230" data-suffix=" ms">1230 ms</b></div>
            <div className="speed__row"><span className="mono">after</span><i className="bar bar--fast" style={{ ["--v" as string]: 115 / 1230 }} /><b className="display" data-count="115" data-suffix=" ms">115 ms</b></div>
          </div>
          <p className="speed__x mono"><b data-count="10.7" data-dec="1" data-suffix="×">10.7×</b> faster · <span className="tag tag--m">measured</span> on the box</p>
        </section>

        <section className="nums rv">
          <span className="mono deep__k">numbers, on the box</span>
          <ul>
            {[
              ["~0.6 s", "from you stopping talking to Cortex's first sound", "m"],
              ["282 ms", "to read a camera view on the NPU (4.2× faster than CPU only)", "m"],
              ["~24", "tokens (word pieces) generated per second", "m"],
              ["12 / 12", "test views answered correctly, in text and speech", "m"],
              ["85 / 85", "engine tests passing", "t"],
              ["68 ms", "to plan a route across Singapore, offline", "m"],
              ["100k", "places in the offline Singapore map", "m"],
              ["~111 ms", "from an obstacle to a vibration on your head", "s"],
            ].map(([v, k, t]) => (
              <li key={k}><b className="display">{v}</b><span>{k}</span><i className={`tag tag--${t}`}>{t === "m" ? "measured" : t === "t" ? "tested" : "simulated"}</i></li>
            ))}
          </ul>
          <p className="nums__rej mono">rejected after measuring: flash attention (no gain) · Vulkan GPU (slower) · more than 4 threads (slower)</p>
        </section>
      </div>

      {/* safety */}
      <section className="safe">
        <div className="safe__copy rv">
          <span className="mono deep__k">safety, by design</span>
          <h3 className="display">The cane owns the ground.<br /><span>Cortex owns head height.</span></h3>
          <p>Cortex only warns about what a cane can&apos;t find: branches, signboards, pipes at head height, things that move in silence. Warning about everything was exactly why V1 failed. The warner runs as its own process on its own core, so nothing the AI does can delay it.</p>
          <p className="mono safe__how">tested against an independent simulator · 100 random seeds × 26 scenes · <span className="tag tag--s">simulated</span>, not yet tuned on the real sensor</p>
        </div>
        <ol className="safe__bars">
          {[
            ["Branch · signboard · pipe at head height", "warn", 100],
            ["Low door header", "warn", 99],
            ["Wall, pole, standing person (the cane's job)", "stay quiet", 94],
            ["Branch in direct sunlight", "warn", 70],
          ].map(([k, must, v]) => (
            <li key={k as string} className={(v as number) < 80 ? "is-weak" : ""}>
              <span className="safe__k">{k}</span>
              <span className="mono safe__must">must {must}</span>
              <span className="safe__track"><i style={{ ["--v" as string]: (v as number) / 100 }} /></span>
              <b className="display" data-count={v as number} data-suffix={k === "Wall, pole, standing person (the cane's job)" ? "–98" : "/100"}>{v}{k === "Wall, pole, standing person (the cane's job)" ? "–98" : "/100"}</b>
            </li>
          ))}
          <li className="safe__note"><span className="note hand">70/100 in sunlight is a known weakness. it&apos;s on the list, not hidden.</span></li>
        </ol>
      </section>

      {/* cost + privacy */}
      <div className="deep__grid deep__grid--b">
        <section className="cost rv">
          <span className="mono deep__k">cost</span>
          <h3 className="display">Assistive tech shouldn&apos;t cost a month&apos;s salary.</h3>
          <div className="cost__bars">
            <div><span className="mono">Cortex V3 prototype parts</span><i className="bar bar--fast" style={{ ["--v" as string]: 156 / 2500 }} /><b className="display" data-count="156" data-prefix="USD ">USD 156</b></div>
            <div><span className="mono">Cortex V4 build (on-device brain)</span><i className="bar bar--mid" style={{ ["--v" as string]: 500 / 2500 }} /><b className="display">USD 400–500</b></div>
            <div><span className="mono">commercial alternatives</span><i className="bar bar--slow" style={{ ["--v" as string]: 1 }} /><b className="display" data-count="2500" data-prefix="USD " data-suffix="+">USD 2,500+</b></div>
          </div>
          <p className="mono cost__src">V4 costs more because the whole brain moved onto the device, and is still at least 5× cheaper than the alternatives · V3 routed spoken requests to the right action 97.7% of the time</p>
        </section>
        <section className="priv rv">
          <span className="mono deep__k">privacy</span>
          <h3 className="display">A camera on someone&apos;s face is a big responsibility.</h3>
          <dl>
            {[["Images & video", "never stored, on the box or on our servers"], ["Memory", "text only (“keys, black, on the table”), never pictures"], ["Location", "shared only with people the user consents to"], ["API keys", "never on the glasses or the box"]].map(([k, v]) => <div key={k}><dt className="mono">{k}</dt><dd>{v}</dd></div>)}
          </dl>
        </section>
      </div>
      <p className="deep__team mono rv">Team of three at Asirive · my role: lead engineering · designed with and for the visually impaired community in Singapore</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Aether: a research project that failed, documented honestly         */
/* ------------------------------------------------------------------ */
export function Research() {
  return (
    <div className="rs">
      <div className="rs__top">
        <div className="rv">
          <p className="rs__lede serif">I tried to train my own language model from scratch on one home graphics card. <mark className="hl">It didn&apos;t work.</mark> This is what I learned from that.</p>
          <dl className="rs__spec">
            {[["goal", "match a 360M-parameter model with about half the size"], ["model", "186.6M parameters · 24 blocks · three unusual components"], ["hardware", "one AMD RX 7600, 8 GB, on Windows"], ["speed", "~4,000 tokens/s → about 19 days for a full run"]].map(([k, v]) => <div key={k}><dt className="mono">{k}</dt><dd>{v}</dd></div>)}
          </dl>
        </div>
        <div className="rs__meter rv" aria-label="Best training run reached about step 1,700 of 100,000">
          <span className="mono deep__k">how far the best run got</span>
          <div className="rs__track"><i className="rs__fill" /><span className="rs__crash mono">collapse ✕</span></div>
          <div className="rs__scale mono"><span>0</span><span>planned: 100,000 steps</span></div>
          <p><b className="display" data-count="1700" data-prefix="~">~1,700</b> steps, then the training blew up (gradient explosion). Every full run so far has collapsed.</p>
        </div>
      </div>

      <h3 className="rs__h display rv">The debugging log</h3>
      <ol className="bugs">
        {[
          ["B1", "The first attention design could see future words (it was cheating).", "found with a probe · redesigned"],
          ["B23", "Labels were shifted twice, so it learned to predict two words ahead.", "caught with a regression test"],
          ["B26", "One component amplified gradients about 1,000×.", "fixed with a mathematical clamp"],
          ["PAF-8", "A low-precision optimizer quietly froze parameters; the safety guard was dead code.", "found by measuring update rates"],
        ].map(([id, what, how]) => (
          <li key={id} className="rv"><b className="mono bugs__id">{id}</b><p>{what}</p><span className="mono bugs__how">{how}</span></li>
        ))}
      </ol>

      <div className="rs__verdict rv">
        <div>
          <span className="mono deep__k">the honest test</span>
          <p>I ran a controlled test of each new component on small models. None clearly beat the simple standard version. One made things worse.</p>
        </div>
        <div>
          <span className="mono deep__k">the decision</span>
          <p>I archived Aether and published it as a <b>negative result</b>: what worked, what didn&apos;t, and the exact next experiment (a plain baseline, then add parts one at a time).</p>
        </div>
        <span className="rec__stamp display rs__stamp">ARCHIVED</span>
      </div>
      <p className="note hand rs__note">knowing when to stop is an engineering skill too.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* How I work: the method that shows up in every README                */
/* ------------------------------------------------------------------ */
export function Process() {
  const steps = [
    ["Listen", "Start with the people who'll use it.", "V1 → V2: SAVH said “too noisy”, so the design went from an alert for everything to one clear voice."],
    ["Prototype", "Get something real into their hands fast.", "Gemini Cortex was a quick bridge between Cortex V2 and V3: under $150, ~800 ms answers."],
    ["Measure", "Numbers decide, not opinions.", "Ideas like flash attention and a GPU path were dropped because measurements said no."],
    ["Be honest", "Write down what's real.", "Every Cortex claim is tagged measured, tested or designed. Aether was archived as a negative result."],
    ["Iterate", "Rebuild with what you learned.", "Cortex: V1, V2, V3, now V4, each one changed by testing."],
  ];
  return (
    <div className="proc">
      <ol className="proc__steps">
        <span className="proc__line" aria-hidden><i /></span>
        {steps.map(([t, s, e], i) => (
          <li key={t} className="proc__step">
            <span className="proc__dot display">{i + 1}</span>
            <h3 className="display">{t}</h3>
            <p className="proc__s serif">{s}</p>
            <p className="proc__e">{e}</p>
          </li>
        ))}
      </ol>
      <blockquote className="proc__q rv">
        <p className="serif">“Nothing is called done until it has run.”</p>
        <cite className="mono">— from the Cortex V4 README I wrote</cite>
      </blockquote>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Toolbox: skills grouped, with where they were used                   */
/* ------------------------------------------------------------------ */
export type Gh = { count: number; langs: { name: string; n: number }[] };
export function Toolbox({ gh }: { gh: Gh }) {
  const groups: [string, [string, string][]][] = [
    ["Hardware & embedded", [["STM32 bare-metal C", "VectorM"], ["ESP32 / ESP32-S3", "Cortex"], ["Raspberry Pi 5 + Hailo-8L", "Cortex V3"], ["Serial protocols · CRC-16", "VectorM"], ["Sensors: ToF, IMU, cameras", "Cortex"], ["CAD", "Cortex"]]],
    ["AI & machine learning", [["Computer vision · YOLO · OpenCV", "Cortex"], ["On-device language models", "Cortex V4"], ["PyTorch training", "Aether"], ["Gemini API · multimodal", "Gemini Cortex, Echo"], ["Ablation studies", "Aether"], ["Voice: VAD, speech-to-text", "Cortex, Cyph"]]],
    ["Software & systems", [["Python · FastAPI", "Cyph, Cortex"], ["C / C++", "VectorM, Cortex"], ["TypeScript · React", "NRPC, Echo, Cyph"], ["Rust · Tauri", "Cyph"], ["SQLite · Express", "NRPC, Echo"], ["TLS pinning · auth", "Cyph, NRPC"]]],
  ];
  const total = gh.langs.reduce((a, l) => a + l.n, 0) || 1;
  return (
    <div className="tb">
      <div className="tb__groups">
        {groups.map(([g, items]) => (
          <section key={g} className="tb__g rv">
            <h3 className="display">{g}</h3>
            <ul>{items.map(([k, w]) => <li key={k}><span>{k}</span><i aria-hidden /><b className="mono">{w}</b></li>)}</ul>
          </section>
        ))}
      </div>
      <aside className="tb__gh rv">
        <span className="mono deep__k">on github, today</span>
        <b className="display" data-count={gh.count}>{gh.count}</b>
        <span className="mono">original repositories</span>
        <div className="tb__bar">{gh.langs.map((l, i) => <i key={l.name} className={`c${i}`} style={{ flex: l.n / total }} />)}</div>
        <ul className="tb__legend mono">{gh.langs.map((l, i) => <li key={l.name}><i className={`c${i}`} />{l.name} · {l.n}</li>)}</ul>
        <p className="mono tb__since">building since 2022</p>
      </aside>
    </div>
  );
}
