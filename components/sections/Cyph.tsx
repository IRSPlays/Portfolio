"use client";
import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import Reveal, { SplitReveal } from "../Reveal";
import CyphChat from "../cyph/CyphChat";
import Widgets from "../cyph/Widgets";
import SystemMap from "../cyph/SystemMap";
import ArmRig from "../cyph/ArmRig";
import CypherMark from "../CypherMark";
import { CYPH_STATUS } from "@/lib/data";

const REEL = [
  { src: "/art/desktop-home.webp", cap: "Home: a conversation, not a dashboard", w: "wide" },
  { src: "/art/desktop-chat.webp", cap: "Reply streaming; mood tag drives the face", w: "wide" },
  { src: "/art/phone-tour.webp", cap: "Phone: chat, plan, agenda", w: "tall" },
  { src: "/art/desktop-calendar.webp", cap: "A real planner: day / week / month / agenda", w: "wide" },
  { src: "/art/desktop-memory.webp", cap: "Memory you can read and edit", w: "wide" },
  { src: "/art/phone-chat.webp", cap: "Newest reply in the green bubble", w: "tall" },
  { src: "/art/desktop-arm.webp", cap: "Arm: live joints, camera, jobs", w: "wide" },
  { src: "/art/desktop-moods.webp", cap: "27 moods, drawn live from a pixel rig", w: "wide" },
];

const FEATURES = [
  { k: "voice", t: "“Hey Cyph”", d: "Silero VAD, streaming speech-to-text, barge-in, and a wake word." },
  { k: "memory", t: "Remembers you", d: "Capped Markdown memory, a curator, and a nightly review after 23:00." },
  { k: "study", t: "Study mode", d: "Seven subjects. Answers checked in code, not by the model. Says “not sure” when it is." },
  { k: "speaks first", t: "Speaks first, sparingly", d: "Morning brief, heads-ups, evening nudges. Pauses if you ignore two." },
  { k: "files", t: "Files, with approval", d: "Reads folders you allow. Writes only after you tap Allow. Text in a file is data, never instructions." },
  { k: "telegram", t: "Telegram", d: "Owner-only. “math test fri 9am” files itself, with Undo." },
];

export default function Cyph() {
  const root = useRef<HTMLElement>(null);
  const reel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      // giant title: "CYPHER GOT A BODY" — pixel face scales up behind it
      gsap.timeline({ scrollTrigger: { trigger: ".cy-open", start: "top top", end: "+=120%", scrub: 0.5, pin: true } })
        .fromTo(".cy-open__face", { scale: 0.35, rotate: -8 }, { scale: 1.15, rotate: 0, ease: "none" }, 0)
        .fromTo(".cy-open__l1", { xPercent: -12 }, { xPercent: 8, ease: "none" }, 0)
        .fromTo(".cy-open__l2", { xPercent: 12 }, { xPercent: -8, ease: "none" }, 0)
        .to(".cy-open__glitch", { opacity: 1, duration: 0.1 }, 0.5);

      // screenshot reel: horizontal on vertical scroll
      // (desktop only: on phones the reel is a native swipe row)
      const track = reel.current!;
      const dist = () => track.scrollWidth - window.innerWidth + 64;
      gsap.matchMedia().add("(min-width: 900px)", () => {
        gsap.to(track, {
          x: () => -dist(), ease: "none",
          scrollTrigger: { trigger: ".cy-reel", start: "top top", end: () => `+=${dist()}`, scrub: 0.6, pin: true, invalidateOnRefresh: true },
        });
      });
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <section className="cy" id="cyph" ref={root}>
      <div className="cy-open" data-section-mood="excited" data-section-say="THIS IS MY BODY. well. one of them.">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="cy-open__face px" loading="lazy" decoding="async" src="/art/cyph-face.webp" alt="Cyph's animated pixel face" />
        <div className="cy-open__type">
          <span className="eyebrow">02 — cyph, the furry engineer</span>
          <h2 className="cy-open__l1 display"><CypherMark className="cy-open__mark" /> GOT</h2>
          <h2 className="cy-open__l2 display">A <em className="serif">body.</em></h2>
          <span className="cy-open__glitch mono">[ mood: smug ]</span>
        </div>
      </div>

      <div className="section cy-intro">
        <div className="wrap cy-intro__grid">
          <div>
            <SplitReveal as="h3" className="cy-h" text="A co-engineer that lives on my desktop, my phone, and a robot arm." />
            <Reveal><p className="lede">Cyph plans the day with me, remembers me, talks, and moves a real 6-joint arm. A 24/7 Python server is the brain; one React UI wrapped with Tauri runs on Windows and Android; Telegram covers the rest. The bottom-right corner of every screen belongs to him. (On this site too. Say hi.)</p></Reveal>
            <Reveal className="cy-tags">
              {["Python", "FastAPI", "Rust", "Tauri 2", "React", "Kotlin", "Gemini", "Qwen", "SQLite", "pinned TLS"].map((t) => <span className="chip" key={t}>{t}</span>)}
            </Reveal>
          </div>
          <Reveal delay={150}><CyphChat /></Reveal>
        </div>
      </div>

      <div className="section cy-play" data-section-mood="happy" data-section-say="go on. boop me. the widget, I mean.">
        <div className="wrap cy-play__grid">
          <div className="cy-play__copy">
            <span className="eyebrow">silly widgets</span>
            <SplitReveal as="h3" className="cy-h" text="Widgets built to be played with." />
            <Reveal><p className="lede">On Android, Cyph has eight interactive home-screen widgets that work with no link to home. One design rule ties them together: <em className="serif">the glowing edge is the readout.</em> Progress, fullness, battery, nap time, all as one bright arc running clockwise from the top.</p></Reveal>
            <Reveal className="cy-legend mono">
              <span><i style={{ background: "var(--mint)" }} /> on schedule</span>
              <span><i style={{ background: "var(--spark)" }} /> next up</span>
              <span><i style={{ background: "var(--cyan)" }} /> arm working</span>
              <span><i style={{ background: "var(--pink)" }} /> needs you</span>
            </Reveal>
          </div>
          <Reveal delay={100}><Widgets /></Reveal>
        </div>
      </div>

      <div className="section cy-map" data-section-mood="wise" data-section-say="The architecture. I'm the circle in the middle.">
        <div className="wrap">
          <span className="eyebrow">how he&apos;s wired</span>
          <SplitReveal as="h3" className="cy-h" text="Three doors in. One brain at home." />
          <Reveal><SystemMap /></Reveal>
        </div>
      </div>

      <div className="cy-reel">
        <div className="cy-reel__head">
          <span className="eyebrow">the real app</span>
          <span className="mono">real UI, captured from the running code · sample data</span>
        </div>
        <div className="cy-reel__track" ref={reel}>
          {REEL.map((r, i) => (
            <figure key={r.src} className={`reel ${r.w}`} data-cursor="look">
              <div className="reel__frame">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={r.src} alt={r.cap} loading="lazy" decoding="async" />
              </div>
              <figcaption className="mono"><b>{String(i + 1).padStart(2, "0")}</b> {r.cap}</figcaption>
            </figure>
          ))}
        </div>
      </div>

      <div className="section cy-body" data-section-mood="locked-in" data-section-say="careful. the arm can hurt things. use the e-stop.">
        <div className="wrap cy-body__grid">
          <div>
            <span className="eyebrow">his body // vectorm</span>
            <SplitReveal as="h3" className="cy-h" text="Six joints. Bare metal. Feelings." />
            <Reveal><p className="lede">The arm runs bare-metal C on an STM32: no HAL, no RTOS, a CRC-16 serial protocol. A daemon layers motion: an always-on <em className="serif">alive</em> layer (breathing, glances) under the mood layer under task moves. Cyph moves it by words, like <code className="mono">[turn right 40]</code>, or by jobs streamed to Gemini Robotics-ER.</p></Reveal>
          </div>
          <Reveal delay={120}><ArmRig /></Reveal>
        </div>

        <div className="wrap feats">
          {FEATURES.map((f, i) => (
            <Reveal key={f.k} className="feat" delay={i * 60}>
              <span className="mono">{String(i + 1).padStart(2, "0")} / {f.k}</span>
              <h4 className="display">{f.t}</h4>
              <p>{f.d}</p>
            </Reveal>
          ))}
        </div>

        <div className="wrap diag" data-mood="wise" data-say="Measured, not assumed.">
          <div className="diag__head">
            <span className="mono">honest status // diagnostics</span>
            <span className="mono">what is real, and what is not yet</span>
          </div>
          {CYPH_STATUS.map((s, i) => (
            <Reveal key={s.area} className={`diag__row ${s.state}`} delay={i * 50}>
              <span className={`diag__led ${s.state}`} />
              <span className="diag__area">{s.area}</span>
              <span className="diag__note mono">{s.note}</span>
              <span className="diag__state mono">{s.state === "ok" ? "WORKING" : s.state === "partial" ? "PARTIAL" : "NOT BUILT"}</span>
            </Reveal>
          ))}
          <a className="btn diag__cta" href="https://github.com/IRSPlays/Cyph" target="_blank" rel="noreferrer">read the source on github ↗</a>
        </div>
      </div>
    </section>
  );
}
