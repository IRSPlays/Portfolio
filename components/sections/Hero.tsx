"use client";
import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import SkyShader from "../SkyShader";
import Wires from "../Wires";
import KineticWord from "../KineticWord";
import Sparkles from "../Sparkles";
import FestiveSky from "../festive/FestiveSky";
import { blip, setMood } from "@/lib/bus";
import { scrollToId } from "../Nav";

export default function Hero() {
  const root = useRef<HTMLElement>(null);
  const fox = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current!;
    const ctx = gsap.context(() => {
      const intro = gsap.timeline({ paused: true, defaults: { ease: "expo.out" } });
      intro
        .from(".hero__name .kw__c", { yPercent: 110, opacity: 0, duration: 1.4, stagger: 0.06 })
        .from(".hero__fox", { yPercent: 18, opacity: 0, duration: 1.6 }, 0.15)
        .from(".hero__sub > *", { y: 30, opacity: 0, duration: 1, stagger: 0.08 }, 0.5);
      const go = () => intro.play();
      const main = document.getElementById("main");
      if (main?.dataset.booted === "1") go();
      else {
        const mo = new MutationObserver(() => { if (main?.dataset.booted === "1") { go(); mo.disconnect(); } });
        if (main) mo.observe(main, { attributes: true });
      }

      gsap.timeline({ scrollTrigger: { trigger: el, start: "top top", end: "bottom top", scrub: true } })
        .to(".hero__name", { scale: 1.18, yPercent: -18, opacity: 0.15, ease: "none" }, 0)
        .to(".hero__fox", { yPercent: -22, ease: "none" }, 0)
        .to(".hero__sub", { y: -120, opacity: 0, ease: "none" }, 0)
        .to(".sky", { opacity: 0.5, ease: "none" }, 0);
    }, el);

    const q = gsap.quickTo(fox.current, "x", { duration: 1.2, ease: "power3" });
    const r = gsap.quickTo(fox.current, "rotation", { duration: 1.2, ease: "power3" });
    const move = (e: PointerEvent) => { const f = e.clientX / innerWidth - 0.5; q(f * -30); r(f * -2); };
    window.addEventListener("pointermove", move, { passive: true });
    return () => { ctx.revert(); window.removeEventListener("pointermove", move); };
  }, []);

  return (
    <section className="hero" id="top" ref={root} data-section-mood="happy" data-section-say="This is the sky outside my window. Roughly.">
      <SkyShader />
      <FestiveSky moon />
      <Sparkles />
      <Wires />

      <h1 className="hero__name display">
        <KineticWord text="HAZIQ" min={250} max={800} />
        <span className="sr-only">Haziq Shah: systems architect, AI/IoT engineer and founder of Asirive</span>
      </h1>

      <div className="hero__fox" ref={fox}>
        <button
          className="hero__foxbtn"
          data-cursor="boop"
          aria-label="Boop Cypher"
          onClick={() => { blip("boop"); setMood({ mood: "excited", say: "HEY! that's the chest core. it's load bearing.", ttl: 2500, priority: 4 }); }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/art/cypher-fullbody.webp" alt="Cypher, a mint-green fox with spiky blue hair in a tech-wear jacket" width={1005} height={1800} fetchPriority="high" />
          <span className="hero__core" />
        </button>
        <span className="hero__tag hand">← that&apos;s Cypher. he&apos;s the fox.</span>
      </div>

      <div className="hero__sub">
        <p className="hero__role mono">systems architect · ai/iot engineer · founder @ asirive</p>
        <p className="hero__line serif">
          I build assistive wearables, edge&nbsp;AI and a furry co-engineer with a body. <span>Failing with honour.</span>
        </p>
        <div className="hero__ctas">
          <button className="btn btn--solid" onClick={() => scrollToId("work")}>See the work ↘</button>
          <button className="btn" onClick={() => scrollToId("fox")} data-mood="excited" data-say="Yes. Yes! Meet me!">Meet the fox ✦</button>
        </div>
      </div>

    </section>
  );
}
