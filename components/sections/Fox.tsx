"use client";
import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import Reveal, { SplitReveal } from "../Reveal";
import StickerSheet from "../fox/StickerSheet";
import { blip, setMood } from "@/lib/bus";
import CypherMark from "../CypherMark";
import type { Mood } from "@/lib/data";

// Interactive reference sheet: hotspots on the full-body art open lore callouts.
const SPOTS: { id: string; x: number; y: number; t: string; d: string; mood: Mood }[] = [
  { id: "ears", x: 63, y: 6, t: "Ears", d: "Black-tipped, pink inside. The left one twitches when a build fails. It twitches a lot.", mood: "uneasy" },
  { id: "hair", x: 44, y: 11, t: "Hair", d: "Cyan, spiky, uncombable. The blue mask under it runs across the eyes like a visor.", mood: "smirk" },
  { id: "core", x: 46, y: 30, t: "Chest core", d: "Glows mint when he's thinking. Load-bearing. Please don't boop it (he likes it when you boop it).", mood: "locked-in" },
  { id: "patch", x: 55, y: 28, t: "TF-UNIT 01", d: "His unit patch. The first of one. No one knows what TF stands for. He says it's classified.", mood: "wise" },
  { id: "wrist", x: 81, y: 45, t: "Wrist terminal", d: "Arm-mounted readouts. Serial monitor on the left, Telegram on the right, always 3% battery.", mood: "panic" },
  { id: "belt", x: 50, y: 47, t: "Utility belt", d: "Pouches, a wrench, two screwdrivers and a spare Raspberry Pi. Probably.", mood: "happy" },
  { id: "tail", x: 18, y: 74, t: "Tail", d: "Mint fading into blue. Wags at 2 Hz when the tests pass. Has been clocked at 4 Hz once.", mood: "excited" },
  { id: "paws", x: 25, y: 52, t: "Paw pads", d: "Blue beans. Yes, they are toe beans. Yes, they type fine.", mood: "happy" },
];

export default function Fox() {
  const root = useRef<HTMLElement>(null);
  const [sel, setSel] = useState(SPOTS[2]);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(".fox__wall", { scale: 1.25, yPercent: -8 }, { scale: 1, yPercent: 8, ease: "none", scrollTrigger: { trigger: ".fox__hero", start: "top bottom", end: "bottom top", scrub: true } });
      gsap.fromTo(".fox__title span", { yPercent: 100 }, { yPercent: 0, stagger: 0.08, duration: 1.2, ease: "expo.out", scrollTrigger: { trigger: ".fox__hero", start: "top 60%" } });
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <section className="fox" id="fox" ref={root}>
      <div className="fox__hero" data-section-mood="happy" data-section-say="Okay. This part is about me. :3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="fox__wall" loading="lazy" decoding="async" src="/art/wallpaper.webp" alt="Cypher reading a holographic blueprint under a dusk sky with telephone poles" />
        <div className="fox__shade" />
        <div className="fox__titlewrap">
          <span className="eyebrow">08 — the fox</span>
          <h2 className="fox__title display"><span>MEET</span> <span className="fox__mark"><CypherMark /></span></h2>
          <p className="serif fox__sub">mascot · co-engineer · resident fox · officially very green</p>
        </div>
      </div>

      <div className="section fox__sheet" data-section-mood="smirk" data-section-say="My reference sheet. Click the dots, I'll explain myself.">
        <div className="wrap fox__grid">
          <div className="ref">
            <div className="ref__paper">
              <span className="ref__title mono">ref sheet // cypher // v1.0</span>
              <div className="ref__fig">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img loading="lazy" decoding="async" src="/art/cypher-fullbody.webp" alt="Cypher full-body reference" />
                {SPOTS.map((s) => (
                  <button key={s.id} className={`hot ${sel.id === s.id ? "on" : ""}`} style={{ left: `${s.x}%`, top: `${s.y}%` }}
                    onClick={() => { setSel(s); blip("chirp"); setMood({ mood: s.mood, say: s.d, ttl: 3000, priority: 3 }); }}
                    aria-label={s.t}>
                    <span />
                  </button>
                ))}
              </div>
              <div className="ref__swatches">
                {[["#7cf2b0", "fur"], ["#1fa8e8", "hair"], ["#3c6fd1", "mask"], ["#f28c9b", "ears"], ["#3e4636", "jacket"], ["#1b2027", "suit"]].map(([c, n]) => (
                  <span key={n}><i style={{ background: c }} /><b className="mono">{n}</b><em className="mono">{c}</em></span>
                ))}
              </div>
            </div>
          </div>
          <div className="lore">
            <SplitReveal as="h3" className="cy-h" text="A fox in a tech-wear jacket." />
            <div className="lore__card" key={sel.id}>
              <span className="mono lore__k">callout // {sel.id}</span>
              <h4 className="display">{sel.t}</h4>
              <p className="hand">{sel.d}</p>
            </div>
            <dl className="lore__dl">
              {[["name", "Cypher"], ["species", "fox (cyber-flavoured)"], ["role", "co-engineer, mascot, morale"], ["unit", "TF-UNIT 01"], ["likes", "booting first try, toe beans, 3am"], ["dislikes", "Windows updates, unpinned certs"], ["motto", "failing with honour"]].map(([k, v]) => (
                <div key={k}><dt className="mono">{k}</dt><dd>{v}</dd></div>
              ))}
            </dl>
          </div>
        </div>
      </div>

      <div className="section fox__stickers" data-section-mood="excited" data-section-say="My sticker sheet! Throw them. I dare you.">
        <div className="wrap">
          <span className="eyebrow">14 official moods</span>
          <SplitReveal as="h3" className="cy-h" text="The sticker sheet." />
          <Reveal><StickerSheet /></Reveal>
        </div>
      </div>

      <div className="section fox__gifs">
        <div className="wrap fox__gifgrid">
          {[
            ["/art/cypher-idle.webp", "idle"], ["/art/cypher-listen.webp", "listen"], ["/art/cypher-talk.webp", "talk"], ["/art/cypher-moods.webp", "moods"],
          ].map(([src, k], i) => (
            <Reveal key={k} className="gifcard" delay={i * 80}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="px" src={src} alt={`Pixel Cypher, ${k}`} loading="lazy" />
              <span className="mono">sprite // {k}</span>
            </Reveal>
          ))}
          <Reveal className="gifcard gifcard--chibi" delay={320}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/art/chibi.webp" alt="Chibi Cypher sticker" loading="lazy" />
            <span className="mono">sticker // chibi</span>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
