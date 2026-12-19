"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Reveal, { SplitReveal } from "../Reveal";
import { setMood } from "@/lib/bus";
import { watchVisible } from "@/lib/visible";

// Drag the core-ring handle: left reveals the human, right reveals the fox.
export default function TwoHalves() {
  const stage = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState(50);
  const touched = useRef(false);
  const side = pos < 40 ? "human" : pos > 60 ? "fox" : "both";

  useEffect(() => {
    // idle sway until someone grabs it
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      raf = 0;
      if (touched.current) return; // grabbed: the sway is over for good
      setPos(50 + Math.sin((t - start) / 1400) * 9);
      raf = requestAnimationFrame(tick);
    };
    const stop = watchVisible(stage.current!, (v) => {
      if (v && !raf && !touched.current) raf = requestAnimationFrame(tick);
      if (!v && raf) { cancelAnimationFrame(raf); raf = 0; }
    });
    return () => { stop(); cancelAnimationFrame(raf); };
  }, []);

  useEffect(() => {
    if (!touched.current) return;
    if (side === "human") setMood({ mood: "smirk", say: "That's Haziq. He does the paperwork.", ttl: 1800 });
    if (side === "fox") setMood({ mood: "happy", say: "And that's me. I do the vibes.", ttl: 1800 });
  }, [side]);

  // the heading never changes; keep it out of the sway's per-frame re-render
  const head = useMemo(() => (
    <div className="halves__head">
      <Reveal><span className="eyebrow">01 — two halves</span></Reveal>
      <SplitReveal className="h-chapter" text="One builder." />
      <SplitReveal className="h-chapter h-chapter--serif" text="Two tails." />
    </div>
  ), []);

  const drag = (e: React.PointerEvent) => {
    touched.current = true;
    const el = stage.current!;
    el.setPointerCapture(e.pointerId);
    const update = (cx: number) => {
      const r = el.getBoundingClientRect();
      setPos(Math.min(96, Math.max(4, ((cx - r.left) / r.width) * 100)));
    };
    update(e.clientX);
    const mv = (ev: PointerEvent) => update(ev.clientX);
    const up = () => { el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", up); };
    el.addEventListener("pointermove", mv);
    el.addEventListener("pointerup", up);
  };

  return (
    <section className="section halves" id="halves">
      <div className="wrap">
        {head}

        <div className={`halves__stage side-${side}`} ref={stage} onPointerDown={drag} data-cursor="drag"
          role="slider" aria-label="Human or fox" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pos)} tabIndex={0}
          onKeyDown={(e) => { if (e.key === "ArrowLeft") { touched.current = true; setPos((p) => Math.max(4, p - 6)); } if (e.key === "ArrowRight") { touched.current = true; setPos((p) => Math.min(96, p + 6)); } }}
        >
          {/* human layer (full) */}
          <div className="halves__layer halves__human">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img loading="lazy" decoding="async" src="/art/haziq.webp" alt="Haziq at his desk, smiling, in an Asirive jacket" draggable={false} />
            <div className="halves__label">
              <span className="mono">human // haziq shah</span>
              <strong className="display">The Architect</strong>
            </div>
          </div>
          {/* fox layer (clipped) */}
          <div className="halves__layer halves__fox" style={{ clipPath: `inset(0 0 0 ${pos}%)` }}>
            <div className="halves__wall" data-bg="/art/wallpaper.webp" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img loading="lazy" decoding="async" src="/art/cypher-fullbody.webp" alt="Cypher, full body reference" draggable={false} />
            <div className="halves__label halves__label--r">
              <span className="mono">fursona // cypher</span>
              <strong className="display">The Fox</strong>
            </div>
          </div>
          <div className="halves__handle" style={{ left: `${pos}%` }}>
            <span className="halves__knob"><i>◂</i><i>▸</i></span>
          </div>
        </div>

        <div className="halves__cols">
          <Reveal className={`halves__col ${side === "fox" ? "dim" : ""}`}>
            <span className="mono halves__k">the human</span>
            <p className="halves__p">
              Haziq Shah. Systems architect, AI/IoT engineer and founder of <a href="https://www.asirive.com" target="_blank" rel="noreferrer" className="ul">Asirive</a>, based in Singapore.
              I bridge multimodal AI with edge hardware: wearables for blind cane users, a language model trained on one GPU, competition infrastructure for a national tournament.
            </p>
            <p className="halves__p serif big">“Human agency should be amplified by AI, not swallowed by it.”</p>
          </Reveal>
          <Reveal className={`halves__col ${side === "human" ? "dim" : ""}`} delay={120}>
            <span className="mono halves__k">the fox</span>
            <p className="halves__p">
              Cypher. Mascot, co-engineer, resident fox. Mint fur, cyan hair that refuses a comb, a tech-wear jacket with a chest core that glows when he&apos;s thinking.
              He started as a pixel sprite on my GitHub. Now he has a server, a phone app and a robot arm.
            </p>
            <p className="halves__p hand big">he&apos;s also very good at being pet. try the corner →</p>
          </Reveal>
        </div>

        <div className="facts">
          {[
            ["34+", "public repos"],
            ["187M", "params, one GPU"],
            ["~0.6s", "Cortex V4 reply"],
            ["1 yr", "SAVH field sessions"],
            ["14", "official moods"],
          ].map(([v, k], i) => (
            <Reveal key={k} className="fact" delay={i * 70}>
              <strong className="display">{v}</strong>
              <span className="mono">{k}</span>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
