"use client";
import { useEffect, useRef } from "react";
import { gsap } from "gsap";

// Pinned: the quote lights up word by word as you scroll; Cypher's head drifts in.
const QUOTE = "I view bugs not as failures, but as necessary renovations for character.";

export default function Manifesto() {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const ctx = gsap.context(() => {
      const words = gsap.utils.toArray<HTMLElement>(".mani__w");
      const tl = gsap.timeline({
        scrollTrigger: { trigger: root.current, start: "top top", end: "+=140%", scrub: 0.6, pin: true },
      });
      tl.to(words, { opacity: 1, color: "var(--paper)", stagger: 0.12, ease: "none", duration: 0.3 })
        .to(".mani__w--hl", { color: "var(--mint)", textShadow: "0 0 30px rgba(124,242,176,.5)", duration: 0.3 }, ">-0.4")
        .fromTo(".mani__head", { yPercent: 60, rotate: -14, opacity: 0 }, { yPercent: 0, rotate: 6, opacity: 1, duration: 1 }, 0.4)
        .fromTo(".mani__sig", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.4 }, ">-0.2");
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <section className="mani" ref={root} data-section-mood="failing-with-honor" data-section-say="This is our whole personality, honestly.">
      <div className="mani__inner">
        <span className="eyebrow">principle_00</span>
        <p className="mani__q display">
          {QUOTE.split(" ").map((w, i) => (
            <span key={i} className={`mani__w ${/renovations|character/.test(w) ? "mani__w--hl" : ""}`}>{w} </span>
          ))}
        </p>
        <div className="mani__sig">
          <span className="serif">— Haziq, after his 40th rewrite</span>
          <span className="mono">pain first. rest later.</span>
        </div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="mani__head" loading="lazy" decoding="async" src="/art/head-failing-with-honor.webp" alt="" />
    </section>
  );
}
