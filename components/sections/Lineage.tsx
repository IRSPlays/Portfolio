"use client";
import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import Reveal, { SplitReveal } from "../Reveal";
import { LINEAGE } from "@/lib/data";

// How the work grew: a family tree of projects, drawn as you scroll.
const POS: Record<string, [number, number, "dead" | "live" | "now"]> = {
  "Cortex V1": [60, 80, "dead"], "Cortex V2": [240, 80, "dead"], "Gemini Cortex": [430, 80, "dead"], "Cortex V3": [620, 80, "live"], "Cortex V4": [820, 80, "now"],
  "SNAP-C1": [240, 230, "dead"], "Aether": [520, 230, "now"], "Copartner": [820, 230, "now"],
  "Tron": [60, 380, "dead"], "Cyph TUI": [240, 420, "dead"], "VectorM": [430, 470, "live"], "Cyph": [620, 400, "live"],
  "Note-Taker": [60, 540, "dead"], "SideKick": [300, 560, "live"],
};

export default function Lineage() {
  const root = useRef<HTMLElement>(null);
  const [hover, setHover] = useState<string | null>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(".lin__edge path", { strokeDashoffset: 1 }, {
        strokeDashoffset: 0, stagger: 0.08, ease: "none",
        scrollTrigger: { trigger: ".lin__svg", start: "top 75%", end: "bottom 55%", scrub: 0.5 },
      });
      gsap.from(".lin__node", { scale: 0, transformOrigin: "center", stagger: 0.04, ease: "back.out(2)", duration: 0.6, scrollTrigger: { trigger: ".lin__svg", start: "top 70%" } });
    }, root);
    return () => ctx.revert();
  }, []);

  const related = (n: string) => !hover || n === hover || LINEAGE.some((l) => (l.from === hover && l.to === n) || (l.to === hover && l.from === n));

  return (
    <section className="section lin" id="lineage" ref={root} data-section-mood="wise" data-section-say="Nothing dies here. It just becomes something else.">
      <div className="wrap">
        <Reveal><span className="eyebrow">04 — lineage</span></Reveal>
        <SplitReveal className="h-chapter" text="Every project" />
        <SplitReveal className="h-chapter h-chapter--serif" text="has a parent." />
        <Reveal><p className="lede">Most of my work is a rewrite of something that failed first. Hover a node to trace its family.</p></Reveal>
        <div className="lin__legend mono">
          <span><i className="dead" /> retired</span><span><i className="live" /> shipped</span><span><i className="now" /> in progress</span>
        </div>
        <span className="swipe-hint mono">swipe the tree →</span>
        <div className="lin__scroll">
          <svg className="lin__svg" viewBox="0 0 960 620" role="img" aria-label="Project lineage graph">
            {LINEAGE.map((l, i) => {
              const [x1, y1] = POS[l.from], [x2, y2] = POS[l.to];
              const mx = (x1 + x2) / 2;
              const on = hover && (l.from === hover || l.to === hover);
              return (
                <g key={i} className={`lin__edge ${on ? "on" : ""} ${hover && !on ? "off" : ""}`}>
                  <path d={`M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`} pathLength={1} strokeDasharray="1" />
                  <text x={mx} y={(y1 + y2) / 2 - 8} className="lin__elbl">{l.label}</text>
                </g>
              );
            })}
            {Object.entries(POS).map(([n, [x, y, s]]) => (
              <g key={n} className={`lin__node ${s} ${related(n) ? "" : "off"} ${hover === n ? "on" : ""}`} transform={`translate(${x} ${y})`}
                onPointerEnter={() => setHover(n)} onPointerLeave={() => setHover(null)}
                data-mood={s === "dead" ? "failing-with-honor" : s === "now" ? "locked-in" : "happy"}
                data-say={s === "dead" ? `${n}: retired with honour.` : s === "now" ? `${n}: cooking right now.` : `${n}: shipped!`}>
                <circle r="16" className="lin__ring" />
                <circle r="7" className="lin__dot" />
                <text y="38" className="lin__lbl">{n}</text>
              </g>
            ))}
          </svg>
        </div>
      </div>
    </section>
  );
}
