"use client";
import { useEffect, useRef, useState } from "react";
import { blip, setMood } from "@/lib/bus";

// The "silly widgets" from Cyph's Android app, rebuilt to work on the web.
// Shared design rule from the README: the glowing edge IS the readout.

function Edge({ value, color = "var(--mint)", spin = false }: { value: number; color?: string; spin?: boolean }) {
  // viewBox matches the widget's real pixel size, so the rounded corners and stroke never distort
  const ref = useRef<SVGSVGElement>(null);
  const [s, setS] = useState({ w: 100, h: 100 });
  useEffect(() => {
    const el = ref.current!;
    const ro = new ResizeObserver(() => setS({ w: el.clientWidth || 100, h: el.clientHeight || 100 }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const { w, h } = s, r = 20, i = 2;
  // rounded rect starting at top centre, clockwise
  const d = `M${w / 2} ${i} H${w - r} A${r - i} ${r - i} 0 0 1 ${w - i} ${r} V${h - r} A${r - i} ${r - i} 0 0 1 ${w - r} ${h - i} H${r} A${r - i} ${r - i} 0 0 1 ${i} ${h - r} V${r} A${r - i} ${r - i} 0 0 1 ${r} ${i} Z`;
  return (
    <svg ref={ref} className={`edge ${spin ? "spin" : ""}`} viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <path d={d} className="edge__base" pathLength={1} />
      <path d={d} className="edge__val" pathLength={1}
        style={{ stroke: color, strokeDasharray: spin ? "0.22 0.78" : `${Math.max(0.001, value)} 1`, filter: `drop-shadow(0 0 4px ${color})` }} />
    </svg>
  );
}

const Face = ({ src, alt = "" }: { src: string; alt?: string }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img className="wface" loading="lazy" decoding="async" src={src} alt={alt} draggable={false} />
);

function Boop() {
  const [n, setN] = useState(0);
  const [state, setState] = useState<"idle" | "purr" | "giggle" | "grumpy">("idle");
  const times = useRef<number[]>([]);
  const t = useRef(0);
  const boop = () => {
    const now = performance.now();
    times.current = [...times.current.filter((x) => now - x < 2000), now];
    setN((v) => v + 1); blip("boop");
    const fast = times.current.length;
    setState(fast > 9 ? "grumpy" : fast > 4 ? "giggle" : "purr");
    if (fast === 10) setMood({ mood: "angry", say: "the snoot has a rate limit.", ttl: 2000 });
    clearTimeout(t.current); t.current = window.setTimeout(() => setState("idle"), 1400);
  };
  const face = state === "grumpy" ? "/art/head-angry.webp" : state === "giggle" ? "/art/head-excited.webp" : state === "purr" ? "/art/head-happy.webp" : "/art/head-base.webp";
  return (
    <button className={`w w22 boop ${state}`} onClick={boop} aria-label="Boop his snoot">
      <Edge value={(n % 50) / 50} color={state === "grumpy" ? "var(--pink)" : "var(--mint)"} />
      <Face src={face} />
      <span className="wline mono">{state === "grumpy" ? "rate limited." : state === "giggle" ? "hehehe" : state === "purr" ? "prrrr" : "boop the snoot"}</span>
      <span className="wsub mono">{n} boops</span>
    </button>
  );
}

function Snack() {
  const [bowl, setBowl] = useState(0.35);
  const [crunch, setCrunch] = useState(false);
  useEffect(() => { const id = setInterval(() => setBowl((b) => Math.max(0, b - 0.01)), 900); return () => clearInterval(id); }, []);
  const feed = () => {
    setBowl((b) => Math.min(1, b + 0.2)); setCrunch(true);
    [0, 90, 180].forEach((d) => setTimeout(() => blip("crunch"), d));
    setTimeout(() => setCrunch(false), 650);
  };
  const color = bowl > 0.5 ? "var(--mint)" : bowl > 0.2 ? "var(--spark)" : "var(--pink)";
  return (
    <button className={`w w22 snack ${crunch ? "crunch" : ""}`} onClick={feed} aria-label="Feed Cyph">
      <Edge value={bowl} color={color} />
      <span className="wbig">🥣</span>
      <span className="wline mono">{crunch ? "crunch crunch" : bowl < 0.2 ? "hungry. very." : "feed him"}</span>
      <span className="wsub mono">bowl {Math.round(bowl * 100)}%</span>
    </button>
  );
}

const ADVICE = ["Deploy on Friday.", "Rewrite it in Rust.", "Sleep is a feature flag.", "Push straight to main.", "The printer will be fine.", "Ship it, test in prod.", "One more feature first.", "The bug is in the hardware."];
function Ball() {
  const [shaking, setShaking] = useState(false);
  const [msg, setMsg] = useState("shake for advice");
  const shake = () => {
    if (shaking) return;
    setShaking(true); setMsg("…"); blip("whoop");
    setTimeout(() => { setShaking(false); setMsg(ADVICE[Math.floor(Math.random() * ADVICE.length)]); blip("chirp"); }, 1100);
  };
  return (
    <button className={`w w22 ball ${shaking ? "shaking" : ""}`} onClick={shake} aria-label="Shake the Cyph-Ball">
      <Edge value={1} spin={shaking} color="var(--lav)" />
      <span className="ball__orb"><span>8</span></span>
      <span className="wline mono">{msg}</span>
      <span className="wsub mono">do not take this advice</span>
    </button>
  );
}

function CoinDice() {
  const [res, setRes] = useState<string>("tap a half");
  const [spin, setSpin] = useState<"" | "coin" | "dice">("");
  const judge = { coin: ["heads. bold.", "tails. as expected.", "heads. the fox approves."], dice: ["a 1. character building.", "6! suspicious.", "3. perfectly mid."] };
  const roll = (k: "coin" | "dice") => {
    if (spin) return;
    setSpin(k); blip("tick");
    setTimeout(() => {
      setSpin("");
      if (k === "coin") { const h = Math.random() < 0.5; setRes(h ? judge.coin[Math.random() < .5 ? 0 : 2] : judge.coin[1]); }
      else { const n = 1 + Math.floor(Math.random() * 6); setRes(n === 1 ? judge.dice[0] : n === 6 ? judge.dice[1] : `${n}. ${n > 3 ? "respectable." : "perfectly mid."}`); }
      blip("chirp");
    }, 900);
  };
  return (
    <div className="w w22 coindice">
      <Edge value={1} spin={!!spin} color="var(--spark)" />
      <div className="cd__halves">
        <button onClick={() => roll("coin")} className={spin === "coin" ? "spin" : ""} aria-label="Flip coin">🪙</button>
        <button onClick={() => roll("dice")} className={spin === "dice" ? "spin" : ""} aria-label="Roll die">🎲</button>
      </div>
      <span className="wline mono">{spin ? "…" : res}</span>
    </div>
  );
}

const EXCUSES = [
  "the 3D printer achieved sentience and is on strike",
  "ROCm updated and now my GPU speaks only HIP",
  "the arm grabbed my pen and won't give it back",
  "I was debugging the debugger",
  "Cypher sat on the keyboard (allegedly)",
  "the serial port is screaming again",
  "Windows decided it was update o'clock",
];
function Excuse() {
  const [e, setE] = useState("tap for an excuse for the block you're on");
  const [rolling, setRolling] = useState(false);
  const go = () => {
    if (rolling) return;
    setRolling(true);
    let k = 0;
    const id = setInterval(() => { setE(EXCUSES[k++ % EXCUSES.length]); blip("type"); }, 70);
    setTimeout(() => { clearInterval(id); setE(EXCUSES[Math.floor(Math.random() * EXCUSES.length)]); setRolling(false); blip("chirp"); }, 900);
  };
  return (
    <button className="w w42 excuse" onClick={go}>
      <Edge value={1} spin={rolling} color="var(--pink)" />
      <span className="mono wk">excuse generator</span>
      <span className="excuse__t serif">“{e}”</span>
    </button>
  );
}

const LOGS = ["> resolving deps…", "> compiling cortex-v4 (0/412)", "> linking aether.so", "> warning: unused fox", "> running 1,204 tests", "> optimizing tail physics", "> packaging apk (unsigned)", "> uploading to nowhere"];
function LookBusy() {
  const [lines, setLines] = useState<string[]>([]);
  const [p, setP] = useState(0);
  const [done, setDone] = useState(false);
  const run = () => {
    if (p > 0 && !done) return;
    setLines([]); setDone(false); setP(0.01);
    let i = 0;
    const id = setInterval(() => {
      i++;
      setLines((l) => [...l.slice(-3), LOGS[i % LOGS.length]]);
      setP(i / 16);
      blip("type");
      if (i >= 16) { clearInterval(id); setDone(true); blip("chirp"); }
    }, 170);
  };
  return (
    <button className="w w42 busy" onClick={run}>
      <Edge value={p} color="var(--cyan)" />
      <span className="mono wk">look busy</span>
      <div className="busy__log mono">
        {lines.length === 0 && <div>tap to look extremely productive</div>}
        {lines.map((l, i) => <div key={i}>{l}</div>)}
        {done && <div className="ok">BUILD SUCCESSFUL <span>(nobody checked)</span></div>}
      </div>
    </button>
  );
}

function Battery() {
  const [lvl, setLvl] = useState<number | null>(null);
  const [poked, setPoked] = useState(false);
  useEffect(() => {
    const nav = navigator as Navigator & { getBattery?: () => Promise<{ level: number; addEventListener: (e: string, f: () => void) => void }> };
    if (nav.getBattery) nav.getBattery().then((b) => { setLvl(b.level); b.addEventListener("levelchange", () => setLvl(b.level)); }).catch(() => setLvl(0.67));
    else setLvl(0.67);
  }, []);
  const v = lvl ?? 0.67;
  const feel = v > 0.8 ? "unstoppable. unbearable." : v > 0.5 ? "fine. existentially fine." : v > 0.2 ? "tired, but in a cool way" : "it's so dark in here";
  return (
    <button className="w w21 batt" onClick={() => { setPoked(true); blip("boop"); setTimeout(() => setPoked(false), 900); }}>
      <Edge value={v} color={v > 0.5 ? "var(--mint)" : v > 0.2 ? "var(--spark)" : "var(--pink)"} />
      <span className="batt__n display">{Math.round(v * 100)}%</span>
      <span className="wline mono">{poked ? "ow." : feel}</span>
    </button>
  );
}

function Nap() {
  const [len, setLen] = useState(20);
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (left === null) return;
    if (left <= 0) { setLeft(null); blip("chirp"); return; }
    const id = setTimeout(() => setLeft((l) => (l ?? 0) - 1), 100); // 1 "minute" = 0.1s, it's a demo
    return () => clearTimeout(id);
  }, [left]);
  return (
    <div className="w w22 nap">
      <Edge value={left === null ? 0 : 1 - left / (len * 10)} color="var(--lav)" />
      {left === null ? (
        <>
          <button className="nap__n display" onClick={() => setLen(len === 10 ? 20 : len === 20 ? 45 : 10)} aria-label="Change nap length">{len}<small>min</small></button>
          <button className="nap__go mono" onClick={() => { setLeft(len * 10); blip("tick"); }}>start</button>
        </>
      ) : (
        <button className="nap__sleep" onClick={() => setLeft(null)} aria-label="Wake him">
          <Face src="/art/head-exhausted.webp" />
          <span className="wline mono">zzz… tap to wake</span>
        </button>
      )}
    </div>
  );
}

export default function Widgets() {
  const [time, setTime] = useState("");
  useEffect(() => {
    const f = () => setTime(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }).format(new Date()));
    f(); const id = setInterval(f, 20000); return () => clearInterval(id);
  }, []);
  return (
    <div className="phone" data-mood="excited" data-say="these are my silly widgets. please boop responsibly.">
      <div className="phone__frame">
        <div className="phone__status mono"><span>{time}</span><span className="phone__cam" /><span>5G ▮▮▮</span></div>
        <div className="phone__wall" data-bg="/art/wallpaper-sm.webp" />
        <div className="phone__grid">
          <Boop />
          <Snack />
          <Excuse />
          <Ball />
          <CoinDice />
          <LookBusy />
          <Nap />
          <div className="w22 wslot">
            <Battery />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img loading="lazy" decoding="async" src="/art/phone-widget-strip-real.webp" alt="The real strip widget on Haziq's home screen" className="wreal" />
          </div>
        </div>
        <div className="phone__dock">
          {["📅", "💬", "🦊", "⚙️"].map((e) => <span key={e}>{e}</span>)}
        </div>
      </div>
      <p className="phone__note mono">↑ fully playable. the battery one reads your real battery.</p>
    </div>
  );
}
