"use client";
import { useState } from "react";
import SkyShader from "../SkyShader";
import Sparkles from "../Sparkles";
import KineticWord from "../KineticWord";
import Reveal from "../Reveal";
import FestiveSky from "../festive/FestiveSky";
import FestiveSwitch from "../festive/FestiveSwitch";
import CypherMark from "../CypherMark";
import { LINKS } from "@/lib/data";
import { blip, setMood } from "@/lib/bus";
import { scrollToId } from "../Nav";

// The sky goes to night. A terminal-style "send a signal" and the links.
export default function Contact() {
  const [copied, setCopied] = useState(false);
  const email = "haziq@asirive.com";
  const copy = async () => {
    try { await navigator.clipboard.writeText(email); setCopied(true); blip("chirp"); setMood({ mood: "thankful", say: "Copied! Send us something nice.", ttl: 2400, priority: 4 }); setTimeout(() => setCopied(false), 2200); } catch { /* ignore */ }
  };
  return (
    <section className="contact" id="contact" data-section-mood="thankful" data-section-say="Thanks for walking with us. Send a signal?">
      <SkyShader className="sky--night" />
      <FestiveSky />
      <Sparkles seed={2} />
      <div className="contact__inner">
        <span className="eyebrow">10 — send a signal</span>
        <h2 className="contact__title display">
          <KineticWord text="SAY HI" min={300} max={800} />
          <span className="serif">or say anything, really.</span>
        </h2>

        <div className="term">
          <div className="term__bar mono"><i /><i /><i /><span>signal.sh</span></div>
          <div className="term__body mono">
            <p><span className="p">$</span> whoami</p>
            <p className="o">haziq shah · systems architect · founder @ asirive · singapore</p>
            <p><span className="p">$</span> open to</p>
            <p className="o">collabs · assistive tech · edge ai · hardware weirdness · fox-related inquiries</p>
            <p><span className="p">$</span> contact --primary</p>
            <button className="term__email" onClick={copy} data-cursor={copied ? "copied!" : "copy"}>
              {email} <span>{copied ? "✓ copied" : "⧉ copy"}</span>
            </button>
          </div>
        </div>

        <div className="links">
          {LINKS.map((l, i) => (
            <Reveal key={l.label} delay={i * 60}>
              <a className="link" href={l.href} target={l.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" onMouseEnter={() => blip("tick")}>
                <span className="mono link__k">{l.label}</span>
                <span className="link__h display">{l.handle}</span>
                <span className="link__arrow">↗</span>
              </a>
            </Reveal>
          ))}
        </div>
      </div>

      {/* sign-off: a paper sticker panel. Cypher docks onto its top-right corner, breaking the edge. */}
      <footer className="foot">
        <div className="fp">
          <div className="fp__copy">
            <span className="fp__eyebrow mono">end of transmission</span>
            <h3 className="fp__title">
              <span className="display">Thanks for</span>
              <span className="serif">walking with us.</span>
            </h3>
            <p className="fp__lede">Haziq builds the things. Cypher keeps morale up. Both of us read every message.</p>
            <dl className="fp__meta">
              <div><dt className="mono">made by</dt><dd>Haziq Shah × Cypher</dd></div>
              <div><dt className="mono">built with</dt><dd>Next.js · WebGL · GSAP</dd></div>
              <div><dt className="mono">secret</dt><dd className="mono">↑↑↓↓←→←→ b a</dd></div>
            </dl>
          </div>
          <div className="fp__dock" id="foot-dock">
            <span className="foot__pad" aria-hidden />
            <div className="fp__plate">
              <strong><CypherMark className="fp__mark" /></strong>
              <span className="mono">chief morale officer · pet him</span>
            </div>
          </div>
          <div className="fp__word" aria-hidden><CypherMark decorative /></div>
        </div>
        <div className="foot__row mono">
          <span>© {new Date().getFullYear()} haziq shah · cypher is a fox, not a trademark</span>
          <span className="foot__btns">
            <FestiveSwitch />
            <a className="foot__top mono" href="/connect">all links ↗</a>
            <button className="foot__top mono" onClick={() => scrollToId("top")}>back to the sky ↑</button>
          </span>
        </div>
      </footer>
    </section>
  );
}
