"use client";
import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import Reveal, { SplitReveal } from "../Reveal";
import BlueprintCard from "../work/BlueprintCard";
import { CORTEX_VERSIONS, featured, PROJECTS } from "@/lib/data";

const cortex = PROJECTS.find((p) => p.slug === "cortex")!;
const aether = PROJECTS.find((p) => p.slug === "aether")!;
const copartner = PROJECTS.find((p) => p.slug === "copartner")!;

export default function Workbench() {
  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      // ---- CORTEX entrance: letters rise, photos wipe open, stats pop ----
      gsap.timeline({ scrollTrigger: { trigger: ".cx__grid", start: "top 75%" }, defaults: { ease: "expo.out" } })
        .from(".cx__badge span", { y: 16, opacity: 0, duration: 0.7, stagger: 0.08 })
        .from(".cx__ch", { yPercent: 70, rotate: 10, opacity: 0, duration: 1.2, stagger: 0.06 }, 0.05)
        .from(".cx__tag", { y: 24, opacity: 0, duration: 1 }, 0.35)
        .from(".cx-photo", { clipPath: "inset(100% 0% 0% 0% round 18px)", duration: 1.4, stagger: 0.16, ease: "power4.inOut" }, 0.1)
        .from(".cx-photo img", { scale: 1.35, duration: 1.8, stagger: 0.16, ease: "power3.out" }, 0.1)
        .from(".cx-photo figcaption", { x: -14, opacity: 0, duration: 0.6, stagger: 0.16 }, 1.1);
      gsap.from(".cx__stat", { y: 34, opacity: 0, scale: 0.9, duration: 0.8, stagger: 0.1, ease: "back.out(2)", scrollTrigger: { trigger: ".cx__stats", start: "top 85%" } });
      gsap.fromTo(".cx-photo--a", { yPercent: 12 }, { yPercent: -12, ease: "none", scrollTrigger: { trigger: ".cx", scrub: true } });
      gsap.fromTo(".cx-photo--b", { yPercent: -6 }, { yPercent: 16, ease: "none", scrollTrigger: { trigger: ".cx", scrub: true } });

      // ---- version cards: dealt onto the table one at a time, arrows draw between them ----
      const deal = gsap.timeline({ scrollTrigger: { trigger: ".cx-rail", start: "top 78%" } });
      deal.from(".cx-rail__head span", { y: 14, opacity: 0, duration: 0.6, stagger: 0.1, ease: "power3.out" })
        .from(".cx-rail__head", { "--rule": 0, duration: 1, ease: "power3.inOut" }, 0);
      gsap.utils.toArray<HTMLElement>(".cx-ver").forEach((card, i) => {
        deal.from(card, { y: 110, x: -30, rotate: i % 2 ? 9 : -9, scale: 0.82, opacity: 0, duration: 0.85, ease: "back.out(1.5)", clearProps: "transform" }, 0.25 + i * 0.32);
        const arrow = card.querySelector(".cx-ver__arrow");
        if (arrow) deal.from(arrow, { scaleX: 0, opacity: 0, transformOrigin: "left center", duration: 0.45, ease: "power3.out" }, 0.25 + i * 0.32 + 0.45);
      });
      deal.from(".cx-ver.s-award .cx-ver__tag", { scale: 2.6, rotate: -24, opacity: 0, duration: 0.5, ease: "back.out(3)" }, ">-0.2");

      // pointer tilt on each version card
      gsap.utils.toArray<HTMLElement>(".cx-ver__card").forEach((el) => {
        const rx = gsap.quickTo(el, "rotationX", { duration: 0.6, ease: "power3" });
        const ry = gsap.quickTo(el, "rotationY", { duration: 0.6, ease: "power3" });
        const yy = gsap.quickTo(el, "y", { duration: 0.6, ease: "power3" });
        el.addEventListener("pointermove", (e) => {
          const r = el.getBoundingClientRect();
          ry(((e.clientX - r.left) / r.width - 0.5) * 14);
          rx(-((e.clientY - r.top) / r.height - 0.5) * 12);
          yy(-6);
        });
        el.addEventListener("pointerleave", () => { rx(0); ry(0); yy(0); });
      });

      // the bench: horizontal scroll of blueprint cards
      const mm = gsap.matchMedia();
      mm.add("(min-width: 900px)", () => {
        const t = track.current!;
        const dist = () => t.scrollWidth - window.innerWidth;
        gsap.to(t, {
          x: () => -dist(), ease: "none",
          scrollTrigger: { trigger: ".bench", start: "top top", end: () => `+=${dist()}`, scrub: 0.7, pin: true, invalidateOnRefresh: true },
        });
      });
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <section className="work" id="work" ref={root}>
      <div className="section work__head">
        <div className="wrap">
          <Reveal><span className="eyebrow">03 — the workbench</span></Reveal>
          <SplitReveal className="h-chapter" text="Things I built" />
          <SplitReveal className="h-chapter h-chapter--serif" text="(and rebuilt)." />
        </div>
      </div>

      {/* ---------------- CORTEX: the flagship ---------------- */}
      <div className="cx section" data-section-mood="wise" data-section-say="Cortex is the one that matters most. It's for people.">
        <div className="wrap cx__grid">
          <div className="cx__copy">
            <div className="cx__badge mono"><span>★ flagship</span><span>asirive</span></div>
            <h3 className="cx__title display" aria-label="Cortex">{"CORTEX".split("").map((c, i) => <span key={i} className="cx__ch" aria-hidden>{c}</span>)}</h3>
            <p className="cx__tag serif">{cortex.tagline}</p>
            <Reveal><p className="lede">{cortex.blurb}</p></Reveal>
            <div className="cx__stats">
              {cortex.stats!.map((s) => (
                <div key={s.k} className="cx__stat"><strong className="display">{s.v}</strong><span className="mono">{s.k}</span></div>
              ))}
            </div>
            <div className="cx__links">
              <a className="btn btn--solid" href={cortex.live} target="_blank" rel="noreferrer">asirive.com/cortex ↗</a>
              <a className="btn" href={cortex.repo} target="_blank" rel="noreferrer">source ↗</a>
            </div>
          </div>
          <div className="cx__photos">
            <figure className="cx-photo cx-photo--a">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/art/cortex-v3-worn.webp" alt="Haziq wearing Cortex V3 glasses" loading="lazy" />
              <figcaption className="mono">V3, worn</figcaption>
            </figure>
            <figure className="cx-photo cx-photo--b">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/art/cortex-v3-hardware.webp" alt="Cortex V3 hardware: Raspberry Pi 5 and Hailo-8L" loading="lazy" />
              <figcaption className="mono">Pi 5 + Hailo-8L</figcaption>
            </figure>
            <figure className="cx-photo cx-photo--c">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/art/savh-field-test.webp" alt="Field test session with SAVH" loading="lazy" />
              <figcaption className="mono">SAVH field session</figcaption>
            </figure>
          </div>
        </div>
        <div className="wrap cx-rail">
          <div className="cx-rail__head mono">
            <span>how cortex grew</span>
            <span>three rounds of listening · one more underway</span>
          </div>
          <ol className="cx-rail__list">
            {CORTEX_VERSIONS.map((v, i) => {
              const s = v.status === "AWARD" ? "award" : v.status === "IN DEV" ? "dev" : "retired";
              return (
                <li key={v.v} className={`cx-ver s-${s}`} data-mood={s === "retired" ? "failing-with-honor" : s === "award" ? "excited" : "locked-in"} data-say={v.note}>
                  <div className="cx-ver__card">
                    <div className="cx-ver__top">
                      <strong className="display">{v.v}</strong>
                      <span className="cx-ver__tag mono">{s === "award" ? "★ award" : s === "dev" ? <><i className="cx-ver__live" />in progress</> : "retired"}</span>
                    </div>
                    <span className="cx-ver__hw mono">{v.hw}</span>
                    <p>{v.note}</p>
                  </div>
                  {i < CORTEX_VERSIONS.length - 1 && <span className="cx-ver__arrow" aria-hidden>→</span>}
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      {/* ---------------- AETHER + COPARTNER ---------------- */}
      <div className="section duo">
        <div className="wrap duo__grid">
          <Reveal className="duo__card aether" data-section-mood="locked-in" data-section-say="Shh. Aether is training. Do not touch the GPU.">
            <div className="duo__head mono"><span>No. 02 · software</span><span className="duo__pill">R&amp;D</span></div>
            <h3 className="display">AETHER</h3>
            <p className="serif duo__tag">{aether.tagline}</p>
            <p className="duo__p">{aether.blurb}</p>
            <div className="duo__stats">{aether.stats!.map((s) => <div key={s.k}><strong className="display">{s.v}</strong><span className="mono">{s.k}</span></div>)}</div>
            <dl className="duo__spec">
              {[["architecture", "PolyMamba2 + CC-FSA"], ["training", "PyTorch · ROCm / HIP"], ["machine", "Windows 11 · one RX 7600"], ["formerly", "SNAP-C1"]].map(([k, v]) => (
                <div key={k}><dt className="mono">{k}</dt><dd>{v}</dd></div>
              ))}
            </dl>
            <a className="duo__link mono" href={aether.repo} target="_blank" rel="noreferrer">read the code ↗</a>
          </Reveal>
          <Reveal className="duo__card copartner" delay={120}>
            <div className="duo__head mono"><span>No. 03 · ambient</span><span className="duo__pill">R&amp;D</span></div>
            <h3 className="display">COPARTNER</h3>
            <p className="serif duo__tag">{copartner.tagline}</p>
            <p className="duo__p">{copartner.blurb}</p>
            <dl className="duo__spec">
              {[["layer", "OS-level harness"], ["for", "creative professionals"], ["mode", "silent until summoned"], ["entry", "Build with Gemini XPRIZE 2026"]].map(([k, v]) => (
                <div key={k}><dt className="mono">{k}</dt><dd>{v}</dd></div>
              ))}
            </dl>
            <a className="duo__link mono" href={copartner.repo} target="_blank" rel="noreferrer">read the code ↗</a>
          </Reveal>
        </div>
      </div>

      {/* ---------------- THE BENCH (horizontal) ---------------- */}
      <div className="bench" data-section-mood="locked-in" data-section-say="Blueprints. Hover one and it prints.">
        <div className="bench__head">
          <span className="eyebrow">featured // {featured.length} blueprints</span>
          <span className="mono">hover to print · drag your eyes →</span>
        </div>
        <div className="bench__track" ref={track}>
          {featured.map((p, i) => <BlueprintCard key={p.slug} p={p} index={i} />)}
          <a className="bench__more" href="#archive" onClick={(e) => { e.preventDefault(); window.__lenis?.scrollTo("#archive"); }}>
            <span className="display">+ more</span>
            <span className="mono">in the archive ↓</span>
          </a>
        </div>
      </div>
    </section>
  );
}
