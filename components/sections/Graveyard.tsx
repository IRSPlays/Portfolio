"use client";
import { useState } from "react";
import Reveal, { SplitReveal } from "../Reveal";
import { GRAVEYARD } from "@/lib/data";
import { blip, setMood } from "@/lib/bus";

// The renovation graveyard, set as a newspaper obituary page: paper, ink, one column per life.
export default function Graveyard() {
  const [flowers, setFlowers] = useState<Record<string, number>>({});
  const pay = (n: string) => {
    setFlowers((f) => ({ ...f, [n]: (f[n] ?? 0) + 1 }));
    blip("chirp");
    setMood({ mood: "thankful", say: `${n} appreciates the flower.`, ttl: 1800, priority: 3 });
  };
  return (
    <section className="section grave" id="graveyard" data-section-mood="failing-with-honor" data-section-say="Pour one out. Then rewrite it.">
      <div className="wrap">
        <div className="gz__mast mono">
          <span>The Renovation Gazette</span>
          <span>Vol. 07 · Obituaries</span>
          <span>Est. failing with honour</span>
        </div>

        <div className="gz__head">
          <div>
            <Reveal><span className="eyebrow gz__eyebrow">07 — renovation graveyard</span></Reveal>
            <SplitReveal className="h-chapter gz__title" text="Here lie the" />
            <SplitReveal className="h-chapter h-chapter--serif gz__title2" text="renovations." />
            <Reveal><p className="gz__lede">Bugs aren&apos;t failures. They&apos;re renovations for character. These projects didn&apos;t make it, but every one of them taught the next one how to live. Leave a flower.</p></Reveal>
          </div>
          <Reveal className="gz__sticker" delay={120}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img loading="lazy" decoding="async" src="/art/head-failing-with-honor.webp" alt="Cypher, failing with honour" />
            <span className="hand">in loving memory. mostly.</span>
          </Reveal>
        </div>

        <ol className="gz__list">
          {GRAVEYARD.map((g, i) => (
            <Reveal as="li" key={g.name} className="gz__row" delay={i * 60}>
              <span className="gz__no mono">No. {String(i + 1).padStart(2, "0")}</span>
              <div className="gz__name" data-mood="failing-with-honor" data-say={`RIP ${g.name}. It became ${g.became}.`}>
                <h4 className="display">{g.name}</h4>
                <span className="mono">{g.years}</span>
              </div>
              <p className="gz__ep serif">“{g.epitaph}”</p>
              <div className="gz__after">
                <span className="gz__reborn mono">reborn as <b>{g.became}</b></span>
                <button className="gz__flower mono" onClick={() => pay(g.name)}>
                  ✿ {flowers[g.name] ? `${flowers[g.name]} flower${flowers[g.name] > 1 ? "s" : ""}` : "leave a flower"}
                </button>
              </div>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}
