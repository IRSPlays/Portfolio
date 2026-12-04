"use client";
import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import Reveal, { SplitReveal } from "../Reveal";
import { MILESTONES } from "@/lib/data";

export default function Log() {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(".log__spine i", { scaleY: 0 }, { scaleY: 1, ease: "none", scrollTrigger: { trigger: ".log__list", start: "top 70%", end: "bottom 60%", scrub: true } });
    }, root);
    return () => ctx.revert();
  }, []);
  return (
    <section className="section log" id="log" ref={root} data-section-mood="excited" data-section-say="The highlight reel. I was there for all of it.">
      <div className="wrap log__grid">
        <div className="log__side">
          <Reveal><span className="eyebrow">09 — log</span></Reveal>
          <SplitReveal className="h-chapter" text="The log." />
          <Reveal><p className="lede">Awards, field sessions, late nights. Most entries end with &ldquo;and then we rebuilt it.&rdquo;</p></Reveal>
          <Reveal className="log__award">
            <span className="display">TKKYIA</span>
            <span className="mono">2026 · merit award · student category</span>
            <span className="serif">Tan Kah Kee Young Inventors&apos; Award, for Cortex V3.</span>
          </Reveal>
        </div>
        <ol className="log__list">
          <span className="log__spine" aria-hidden><i /></span>
          {MILESTONES.map((m, i) => (
            <Reveal as="li" key={m.title} className="log__item" delay={i * 40}>
              <span className="log__date mono">{m.date}</span>
              <h4 className="display">{m.title}</h4>
              <p>{m.body}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}
