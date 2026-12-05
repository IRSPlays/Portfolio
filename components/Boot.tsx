"use client";
import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";

// Boot screen: a scripted, paced "fake" load (bursts, stalls, log lines) that is still gated on the
// real first-screen assets (fonts, hero art, page load), so it never lifts before the page is ready.
type Task = { id: string; label: string; weight: number; run: (onBytes: (f: number) => void) => Promise<string> };

const kb = (n: number) => `${Math.max(1, Math.round(n / 1024))} KB`;

// wait until an image is downloaded and decoded; report its real size from resource timing
function waitImage(src: string, onDone: (f: number) => void): Promise<string> {
  const size = () => {
    const e = performance.getEntriesByType("resource").find((r) => r.name.endsWith(src)) as PerformanceResourceTiming | undefined;
    return e && e.decodedBodySize ? kb(e.decodedBodySize) : "cached";
  };
  return new Promise((resolve) => {
    // a standalone request: the browser shares the in-flight/cached download with the page's own <img>
    const img = new Image(); img.decoding = "async"; img.src = src;
    const fin = () => { img.decode().catch(() => {}).finally(() => { onDone(1); resolve(size()); }); };
    if (img.complete && img.naturalWidth) fin();
    else { img.addEventListener("load", fin, { once: true }); img.addEventListener("error", () => { onDone(1); resolve("skipped"); }, { once: true }); }
  });
}

const TASKS: Task[] = [
  { id: "fonts", label: "type: bricolage · instrument · jetbrains", weight: 2, run: async (p) => { await document.fonts.ready; p(1); return `${document.fonts.size} faces`; } },
  { id: "body", label: "fursona: cypher-fullbody.webp", weight: 6, run: (p) => waitImage("/art/cypher-fullbody.webp", p) },
  { id: "idle", label: "sprite: cypher-idle.webp", weight: 1, run: (p) => waitImage("/art/cypher-idle.webp", p) },
  { id: "head", label: "mood: head-base.webp", weight: 1, run: (p) => waitImage("/art/head-base.webp", p) },
  {
    id: "page", label: "page: scripts + layout", weight: 2,
    run: (p) => new Promise((r) => {
      const done = () => { p(1); r(`${performance.getEntriesByType("resource").length} files`); };
      if (document.readyState === "complete") done(); else window.addEventListener("load", done, { once: true });
    }),
  },
];
const TOTAL = TASKS.reduce((a, t) => a + t.weight, 0);

// The show: a scripted climb with bursts and stalls, like a real boot. [target, seconds to get there, pause after]
const SCRIPT: [number, number, number][] = [
  [0.16, 0.22, 0.08], [0.34, 0.26, 0.16], [0.41, 0.12, 0.2], [0.6, 0.28, 0.08], [0.69, 0.14, 0.18], [0.84, 0.24, 0.1], [0.93, 0.18, 0],
];
// log lines print as the counter passes each threshold
const row = (k: string, v = "ok") => `${k} ${".".repeat(Math.max(3, 38 - k.length))} ${v}`;
const LINES: [number, string][] = [
  [0.04, row("handshake: hazserver.local")],
  [0.18, row("pin tls sha256: 9f:c1:7a:…:e2")],
  [0.35, row("load fursona: cypher")],
  [0.52, row("mount tail")],
  [0.66, row("calibrate ears (L/R)")],
  [0.82, row("sync moods: 14/14")],
  [0.95, row("paint sky shader")],
];
const MIN_MS = 2000;   // let the show play out (~3.5 s total with the exit)
const MAX_MS = 12000;  // never trap anyone on a bad connection

export default function Boot({ onDone }: { onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [gone, setGone] = useState(false);
  const [pct, setPct] = useState(0);
  const [log, setLog] = useState<string[]>([]);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) { setGone(true); onDone(); return; }

    const el = root.current!;
    const ring = el.querySelector<SVGCircleElement>(".boot__prog")!;
    const start = performance.now();
    const frac: Record<string, number> = {};
    const shown = { v: 0 };
    let finished = false, leaving = false;

    // intro: the frame draws itself while the real work starts underneath
    gsap.timeline({ defaults: { ease: "power3.out" } })
      .to(el.querySelector(".boot__track"), { strokeDashoffset: 0, duration: 0.7, ease: "power2.inOut" }, 0);
    const spin = gsap.to(el.querySelector(".boot__spin"), { rotation: 360, svgOrigin: "100 100", duration: 3, repeat: -1, ease: "none" });
    // chibi Cypher pops in, then idles with a little bob + sway while it loads
    const chibi = el.querySelector(".boot__chibi");
    gsap.fromTo(chibi, { scale: 0.4, rotation: -14, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: 0.6, ease: "back.out(2.2)" });
    const pulse = gsap.timeline({ repeat: -1, delay: 0.6 })
      .to(chibi, { y: -8, rotation: 3, duration: 0.45, ease: "sine.inOut" })
      .to(chibi, { y: 0, rotation: -3, duration: 0.45, ease: "sine.inOut" })
      .to(chibi, { rotation: 0, duration: 0.2, ease: "sine.inOut" });

    const real = () => TASKS.reduce((a, t) => a + (frac[t.id] ?? 0) * t.weight, 0) / TOTAL;

    // scripted climb; it parks at 90% and creeps until the real first-screen assets are in, then finishes
    const fake = { v: 0 };
    const climb = gsap.timeline({ delay: 0.1 });
    SCRIPT.forEach(([v, d, pause]) => { climb.to(fake, { v, duration: d, ease: "power2.out" }).to({}, { duration: pause }); });
    let printed = 0, ending: gsap.core.Tween | null = null;
    let lastT = performance.now();
    const tick = () => {
      const now = performance.now(), dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
      if (!finished && climb.progress() === 1) fake.v = Math.min(0.98, fake.v + dt * (0.02 + real() * 0.02)); // slow creep while waiting
      if (finished && climb.progress() === 1 && !ending && performance.now() - start > MIN_MS) {
        ending = gsap.to(fake, { v: 1, duration: 0.3, ease: "power2.inOut", onComplete: () => leave() });
      }
      shown.v = fake.v;
      while (printed < LINES.length && shown.v >= LINES[printed][0]) { const line = LINES[printed][1]; setLog((l) => [...l, line]); printed++; }
      ring.style.strokeDashoffset = String(1 - shown.v);
      setPct(Math.round(shown.v * 100));
    };
    gsap.ticker.add(tick);

    const leave = () => {
      if (leaving) return;
      leaving = true;
      gsap.ticker.remove(tick);
      climb.kill(); ending?.kill();
      ring.style.strokeDashoffset = "0";
      setPct(100);
      setLog([...LINES.map((x) => x[1]), row("status: failing with honour", "nominal")]);
      gsap.timeline({ delay: 0.15 })
        // happy hop at 100%, then he shrinks away with the rings and the curtain opens
        .to(chibi, { y: -26, rotation: 0, scale: 1.08, duration: 0.2, ease: "power2.out", onStart: () => { pulse.kill(); } }, 0)
        .to(chibi, { y: 0, scale: 1, duration: 0.22, ease: "bounce.out" }, 0.2)
        .to(el.querySelectorAll(".boot__text, .boot__log, .boot__pct, .boot__skip, .boot__mark"), { opacity: 0, duration: 0.3 }, 0.3)
        .to(el.querySelector(".boot__center"), { scale: 0.06, opacity: 0, duration: 0.5, ease: "expo.in" }, 0.45)
        .to(el, { clipPath: "circle(0% at 50% 50%)", duration: 0.7, ease: "expo.inOut" }, 0.8)
        .add(() => onDone(), 0.95)
        .add(() => { spin.kill(); setGone(true); });
    };

    TASKS.forEach((t) => {
      t.run((f) => { frac[t.id] = f; })
        .then(() => { frac[t.id] = 1; })
        .catch(() => { frac[t.id] = 1; })
        .finally(() => { if (TASKS.every((x) => frac[x.id] === 1)) finished = true; });
    });

    const bail = window.setTimeout(() => { TASKS.forEach((t) => (frac[t.id] = 1)); finished = true; }, MAX_MS);
    const skip = () => { TASKS.forEach((t) => (frac[t.id] = 1)); finished = true; shown.v = 1; leave(); };
    el.addEventListener("click", skip);
    window.addEventListener("keydown", skip, { once: true });
    return () => {
      gsap.ticker.remove(tick); climb.kill(); spin.kill(); pulse.kill(); window.clearTimeout(bail);
      el.removeEventListener("click", skip); window.removeEventListener("keydown", skip);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (gone) return null;
  return (
    <div className="boot" ref={root} role="progressbar" aria-label="Loading" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
      <div className="boot__center">
        <svg className="boot__ring" viewBox="0 0 200 200" aria-hidden>
          <circle className="boot__track" cx="100" cy="100" r="97" pathLength={1} strokeDasharray="1" strokeDashoffset="1" stroke="var(--line-2)" />
          <circle className="boot__spin" cx="100" cy="100" r="90" pathLength={1} strokeDasharray="0.12 0.05" stroke="var(--cyan)" strokeWidth="1.5" opacity="0.7" />
          <circle className="boot__prog" cx="100" cy="100" r="82" pathLength={1} strokeDasharray="1" strokeDashoffset="1" stroke="var(--mint)" strokeWidth="5" strokeLinecap="round" transform="rotate(-90 100 100)" />
        </svg>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="boot__chibi" src="/art/chibi-boot.webp" alt="" width={480} height={480} fetchPriority="high" draggable={false} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="boot__mark" src="/brand/cypher-lockup.webp" alt="" width={1600} height={563} fetchPriority="low" draggable={false} />
      </div>
      <div className="boot__pct display">{String(pct).padStart(3, "0")}</div>
      <div className="boot__text mono">signal // loading {pct}%</div>
      <pre className="boot__log">
        {log.map((l, i) => <div key={i}>{"> "}{l}</div>)}
      </pre>
      <div className="boot__skip mono">click to skip</div>
    </div>
  );
}
