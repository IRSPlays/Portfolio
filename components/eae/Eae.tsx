"use client";
import { useEffect, useRef, useState } from "react";
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CORTEX_VERSIONS, LINKS, PROJECTS } from "@/lib/data";
import { CortexDeep, Process, Research, Toolbox, type Gh } from "./Deep";

gsap.registerPlugin(ScrollTrigger);

/* ------------------------------------------------------------------
   /eae — Early Admissions Exercise portfolio, drawn as an engineering
   drawing set: paper, blueprint grid, title blocks, dimension lines,
   redline notes. Cypher appears only as the "checked by" stamp.
   ------------------------------------------------------------------ */

const SHEETS = [
  { id: "title", n: "01", label: "Title sheet" },
  { id: "statement", n: "02", label: "Statement" },
  { id: "case", n: "03", label: "Case study" },
  { id: "deep", n: "04", label: "Engineering depth" },
  { id: "exhibits", n: "05", label: "Exhibits" },
  { id: "research", n: "06", label: "Research" },
  { id: "process", n: "07", label: "How I work" },
  { id: "toolbox", n: "08", label: "Toolbox" },
  { id: "evidence", n: "09", label: "Evidence map" },
  { id: "record", n: "10", label: "Record" },
  { id: "reflection", n: "11", label: "Reflection" },
  { id: "next", n: "12", label: "What's next" },
];
const TOTAL = String(SHEETS.length).padStart(2, "0");
const p = (slug: string) => PROJECTS.find((x) => x.slug === slug)!;

const go = (id: string) => {
  const el = document.getElementById(id);
  if (!el) return;
  const l = (window as unknown as { __eaeLenis?: Lenis }).__eaeLenis;
  if (l) l.scrollTo(el, { duration: 1.4 }); else el.scrollIntoView({ behavior: "smooth" });
};

/* ---------- small drawing primitives ---------- */
function Sheet({ id, n, label, note, children, className = "" }: { id: string; n: string; label: string; note?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`sheet ${className}`} id={id} data-sheet={n} data-label={label}>
      <span className="reg reg--tl" aria-hidden /><span className="reg reg--tr" aria-hidden /><span className="reg reg--bl" aria-hidden /><span className="reg reg--br" aria-hidden />
      <header className="sheet__head mono">
        <span className="sheet__no">SHEET {n} / {TOTAL}</span>
        <span className="sheet__label">{label}</span>
        {note && <span className="sheet__note">{note}</span>}
      </header>
      {children}
    </section>
  );
}

function Dim({ label, className = "" }: { label: string; className?: string }) {
  return (
    <div className={`dim ${className}`} aria-hidden>
      <svg viewBox="0 0 100 10" preserveAspectRatio="none">
        <line x1="0" y1="1" x2="0" y2="9" /><line x1="100" y1="1" x2="100" y2="9" />
        <line className="dim__line" x1="0" y1="5" x2="100" y2="5" pathLength={1} />
      </svg>
      <span className="mono">{label}</span>
    </div>
  );
}

const Note = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => <span className={`note hand ${className}`}>{children}</span>;

/* ---------- fixed chrome: crosshair + progress ruler ---------- */
function Crosshair() {
  const h = useRef<HTMLDivElement>(null), v = useRef<HTMLDivElement>(null), r = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!matchMedia("(pointer: fine)").matches) return;
    document.documentElement.classList.add("eae-xhair");
    const move = (e: PointerEvent) => {
      if (h.current) h.current.style.transform = `translate3d(0, ${e.clientY}px, 0)`;
      if (v.current) v.current.style.transform = `translate3d(${e.clientX}px, 0, 0)`;
      if (r.current) {
        r.current.style.transform = `translate3d(${e.clientX + 14}px, ${e.clientY + 14}px, 0)`;
        r.current.textContent = `X ${String(Math.round(e.clientX)).padStart(4, "0")}  Y ${String(Math.round(e.clientY + scrollY)).padStart(5, "0")}`;
      }
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => { window.removeEventListener("pointermove", move); document.documentElement.classList.remove("eae-xhair"); };
  }, []);
  return (
    <div className="xh" aria-hidden>
      <div className="xh__h" ref={h} /><div className="xh__v" ref={v} /><span className="xh__r mono" ref={r} />
    </div>
  );
}

function Ruler({ active }: { active: number }) {
  return (
    <nav className="ruler" aria-label="Sheets">
      <div className="ruler__ticks" aria-hidden>{Array.from({ length: 61 }, (_, i) => <i key={i} className={i % 10 === 0 ? "major" : i % 5 === 0 ? "mid" : ""} />)}</div>
      <div className="ruler__fill" aria-hidden />
      <ol>
        {SHEETS.map((s, i) => (
          <li key={s.id} className={i === active ? "on" : ""}>
            <button className="mono" onClick={() => go(s.id)}><b>{s.n}</b><span>{s.label}</span></button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/* ================================================================== */
export default function Eae({ gh }: { gh: Gh }) {
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const cortex = p("cortex"), cyph = p("cyph"), nrpc = p("nrpc"), vectorm = p("vectorm"), echo = p("echo"), gcortex = p("gemini-cortex");
  const email = LINKS.find((l) => l.label === "Email");
  const ghLink = LINKS.find((l) => l.label === "GitHub");

  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let lenis: Lenis | null = null;
    const raf = (t: number) => lenis?.raf(t * 1000);
    if (!reduced) {
      lenis = new Lenis({ lerp: 0.1 });
      (window as unknown as { __eaeLenis?: Lenis }).__eaeLenis = lenis;
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);
    }

    const ctx = gsap.context(() => {
      const watchSheets = () => {
        // progress ruler + active sheet (created after any pins so positions include the pin spacing)
        gsap.to(".ruler__fill", { scaleY: 1, ease: "none", scrollTrigger: { trigger: root.current, start: "top top", end: "bottom bottom", scrub: 0.3 } });
        gsap.utils.toArray<HTMLElement>(".sheet").forEach((s, i) => {
          ScrollTrigger.create({ trigger: s, start: "top 55%", end: "bottom 55%", onToggle: (st) => st.isActive && setActive(i) });
        });
        ScrollTrigger.refresh();
      };
      if (reduced) { watchSheets(); return; }

      // ---- title sheet intro ----
      gsap.timeline({ defaults: { ease: "expo.out" }, delay: 0.15 })
        .from(".cover .reg", { scale: 0, rotate: 90, duration: 0.9, stagger: 0.06 })
        .from(".cover__meta > *", { y: 14, opacity: 0, duration: 0.7, stagger: 0.06 }, 0.1)
        .from(".cover__ch", { yPercent: 115, rotate: 6, duration: 1.3, stagger: 0.045 }, 0.2)
        .fromTo(".cover__name", { "--w": 60 }, { "--w": 100, duration: 1.8, ease: "power3.out" }, 0.3)
        .from(".cover__tag", { y: 24, opacity: 0, duration: 1 }, 0.8)
        .from(".cover__photo", { clipPath: "inset(0 0 100% 0)", duration: 1.3, ease: "power4.inOut" }, 0.5)
        .from(".cover__eae", { scale: 1.6, rotate: -22, opacity: 0, duration: 0.8, ease: "back.out(1.8)" }, 0.9)
        .from(".toc li", { x: -24, opacity: 0, duration: 0.7, stagger: 0.05 }, 0.9)
        .from(".tblock > div", { opacity: 0, y: 10, duration: 0.5, stagger: 0.04 }, 1.0)
        .from(".tblock__stamp", { scale: 2.4, rotate: -30, opacity: 0, duration: 0.6, ease: "back.out(2.5)" }, 1.6);

      // ---- every sheet: registration marks + header ----
      gsap.utils.toArray<HTMLElement>(".sheet:not(.cover)").forEach((s) => {
        gsap.timeline({ scrollTrigger: { trigger: s, start: "top 80%" } })
          .from(s.querySelectorAll(".reg"), { scale: 0, rotate: 90, duration: 0.8, stagger: 0.05, ease: "expo.out" })
          .from(s.querySelectorAll(".sheet__head > *"), { y: 12, opacity: 0, duration: 0.6, stagger: 0.07, ease: "power3.out" }, 0.1);
      });

      // ---- generic reveals ----
      ScrollTrigger.batch(".rv", { start: "top 88%", onEnter: (els) => gsap.from(els, { y: 34, opacity: 0, duration: 0.9, stagger: 0.08, ease: "power3.out", overwrite: true }) });
      gsap.utils.toArray<HTMLElement>(".chars").forEach((h) => {
        gsap.from(h.querySelectorAll(".ch"), { yPercent: 110, duration: 1, stagger: 0.03, ease: "expo.out", scrollTrigger: { trigger: h, start: "top 85%" } });
      });

      // dimension lines draw, highlighters sweep, redline notes drop in
      gsap.utils.toArray<SVGLineElement>(".dim__line").forEach((l) => gsap.fromTo(l, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.2, ease: "power2.inOut", scrollTrigger: { trigger: l.closest(".dim"), start: "top 90%" } }));
      gsap.utils.toArray<HTMLElement>(".hl").forEach((m) => gsap.fromTo(m, { "--hl": 0 }, { "--hl": 1, duration: 0.9, ease: "power2.inOut", scrollTrigger: { trigger: m, start: "top 82%" } }));
      gsap.utils.toArray<HTMLElement>(".note").forEach((n) => gsap.from(n, { opacity: 0, scale: 0.7, rotate: -12, duration: 0.6, ease: "back.out(2)", scrollTrigger: { trigger: n, start: "top 90%" } }));

      // ---- case study: horizontal drawing strip on desktop ----
      const mm = gsap.matchMedia();
      mm.add("(min-width: 1000px)", () => {
        const track = document.querySelector<HTMLElement>(".case__track")!;
        const pin = document.querySelector<HTMLElement>(".case__pin")!;
        const dist = () => {
          const cs = getComputedStyle(pin);
          return Math.max(0, track.scrollWidth - (pin.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)));
        };
        gsap.timeline({ scrollTrigger: { trigger: ".case__pin", start: "top top", end: () => `+=${dist()}`, scrub: 0.8, pin: true, invalidateOnRefresh: true } })
          .to(track, { x: () => -dist(), ease: "none" }, 0)
          .fromTo(".case__progress i", { scaleX: 0 }, { scaleX: 1, ease: "none" }, 0);
      });

      // iteration rows slide in
      gsap.from(".iter li", { x: -30, opacity: 0, duration: 0.7, stagger: 0.15, ease: "power3.out", scrollTrigger: { trigger: ".iter", start: "top 85%" } });

      // exhibits: plates tilt in
      gsap.utils.toArray<HTMLElement>(".ex").forEach((e, i) => gsap.from(e, { y: 80, rotate: i % 2 ? 2.5 : -2.5, opacity: 0, duration: 1, ease: "power3.out", scrollTrigger: { trigger: e, start: "top 90%" } }));
      gsap.utils.toArray<HTMLElement>(".ex__fig img").forEach((img) => gsap.fromTo(img, { scale: 1.18 }, { scale: 1, ease: "none", scrollTrigger: { trigger: img, start: "top bottom", end: "bottom top", scrub: true } }));

      // evidence map: dots plot themselves row by row
      gsap.from(".ev__dot.on", { scale: 0, duration: 0.45, stagger: 0.035, ease: "back.out(3)", scrollTrigger: { trigger: ".ev", start: "top 75%" } });
      gsap.from(".ev__row", { "--line": 0, duration: 0.8, stagger: 0.06, ease: "power2.out", scrollTrigger: { trigger: ".ev", start: "top 75%" } });

      // record: rubber stamps thunk down
      gsap.utils.toArray<HTMLElement>(".rec__stamp").forEach((s) => gsap.from(s, { scale: 2.6, rotate: -24, opacity: 0, duration: 0.55, ease: "back.out(2.2)", scrollTrigger: { trigger: s, start: "top 88%" } }));

      // reflection: giant numerals drift against the scroll
      gsap.utils.toArray<HTMLElement>(".lesson__n").forEach((n) => gsap.fromTo(n, { yPercent: 30 }, { yPercent: -30, ease: "none", scrollTrigger: { trigger: n.parentElement, start: "top bottom", end: "bottom top", scrub: true } }));

      // signature writes itself, Cypher co-signs
      gsap.timeline({ scrollTrigger: { trigger: ".sign", start: "top 85%" } })
        .fromTo(".sign__name", { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: 1.6, ease: "power2.inOut" })
        .from(".sign__stamp", { scale: 2.2, rotate: 25, opacity: 0, duration: 0.5, ease: "back.out(2.4)" }, "-=0.3");


      // ---- counters: tick up to the real value ----
      gsap.utils.toArray<HTMLElement>("[data-count]").forEach((el) => {
        const end = parseFloat(el.dataset.count || "0");
        if (Number.isNaN(end)) return;
        const dec = parseInt(el.dataset.dec || "0", 10), pre = el.dataset.prefix ?? "", suf = el.dataset.suffix ?? "";
        const from = end > 1900 && end < 2100 && !pre ? end - 24 : 0; // years count up from a little earlier
        const o = { v: from };
        const isYear = from > 0;
        const fmt = (v: number) => pre + (dec ? v.toFixed(dec) : isYear ? String(Math.round(v)) : Math.round(v).toLocaleString("en-US")) + suf;
        el.textContent = fmt(from);
        gsap.to(o, { v: end, duration: 1.6, ease: "power3.out", onUpdate: () => { el.textContent = fmt(o.v); }, scrollTrigger: { trigger: el, start: "top 90%" } });
      });

      // ---- V4 architecture: nodes land, links draw ----
      gsap.timeline({ scrollTrigger: { trigger: ".arch", start: "top 75%" } })
        .from(".arch__node", { opacity: 0, y: 30, duration: 0.7, stagger: 0.15, ease: "power3.out" })
        .fromTo(".arch__link", { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.9, stagger: 0.2, ease: "power2.inOut" }, 0.4)
        .from(".arch__node--main g", { x: -16, opacity: 0, duration: 0.45, stagger: 0.08, ease: "power3.out" }, 0.6);

      // ---- bars grow to scale ----
      gsap.utils.toArray<HTMLElement>(".bar, .safe__track i").forEach((b) => gsap.fromTo(b, { scaleX: 0 }, { scaleX: 1, duration: 1.4, ease: "power3.out", scrollTrigger: { trigger: b, start: "top 88%" } }));

      // ---- Aether: crawls to ~1.7%, then collapses ----
      gsap.timeline({ scrollTrigger: { trigger: ".rs__meter", start: "top 75%" } })
        .fromTo(".rs__fill", { width: "0%" }, { width: "1.7%", duration: 1.4, ease: "power1.in" })
        .fromTo(".rs__crash", { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.35, ease: "back.out(3)" })
        .to(".rs__track", { x: 6, duration: 0.05, repeat: 7, yoyo: true, ease: "none" }, "<")
        .to(".rs__fill", { backgroundColor: "#d64561", duration: 0.2 }, "<");

      // ---- How I work: the line draws, steps pop ----
      gsap.fromTo(".proc__line i", { scaleY: 0, scaleX: 0 }, { scaleY: 1, scaleX: 1, ease: "none", scrollTrigger: { trigger: ".proc__steps", start: "top 70%", end: "bottom 60%", scrub: 0.6 } });
      gsap.utils.toArray<HTMLElement>(".proc__step").forEach((st) => gsap.from(st, { opacity: 0, y: 40, duration: 0.8, ease: "power3.out", scrollTrigger: { trigger: st, start: "top 85%" } }));
      gsap.utils.toArray<HTMLElement>(".proc__dot").forEach((d) => gsap.from(d, { scale: 0, rotate: -90, duration: 0.6, ease: "back.out(2.5)", scrollTrigger: { trigger: d, start: "top 85%" } }));

      // ---- toolbox rows & bug log ----
      gsap.utils.toArray<HTMLElement>(".tb__g").forEach((g) => gsap.from(g.querySelectorAll("li"), { x: -20, opacity: 0, duration: 0.5, stagger: 0.05, ease: "power3.out", scrollTrigger: { trigger: g, start: "top 85%" } }));

      watchSheets();
    }, root);

    return () => { ctx.revert(); if (lenis) { gsap.ticker.remove(raf); lenis.destroy(); } (window as unknown as { __eaeLenis?: Lenis }).__eaeLenis = undefined; };
  }, []);

  const split = (t: string, cls = "ch") => t.split("").map((c, i) => <span key={i} className={cls} aria-hidden>{c === " " ? " " : c}</span>);

  return (
    <div className="eae" ref={root}>
      <div className="eae__grid" aria-hidden />
      <Crosshair />
      <Ruler active={active} />

      <header className="eae-top mono">
        <span>H. SHAH · EAE PORTFOLIO · DRAWING SET A</span>
        <nav><a href="/">main site ↗</a><a href="/connect">links ↗</a></nav>
      </header>

      <main className="eae__main">
        {/* ========== 01 TITLE ========== */}
        <Sheet id="title" n="01" label="Title sheet" note="Early Admissions Exercise · Polytechnic" className="cover">
          <div className="cover__meta mono">
            <span>PORTFOLIO</span><span>APTITUDE · INTEREST · EVIDENCE · REFLECTION</span><span>SCALE 1 : 1</span>
          </div>
          <h1 className="cover__name display" aria-label="Haziq Shah">
            <span className="cover__row">{split("Haziq", "cover__ch")}</span>
            <span className="cover__row cover__row--b">{split("Shah", "cover__ch")}<span className="cover__ch cover__dot">.</span></span>
          </h1>
          <p className="cover__tag serif">A builder who <mark className="hl">listens first</mark>.</p>
          <div className="cover__eae" aria-hidden>
            <span className="cover__eae-word display">EAE</span>
            <span className="mono">early admissions exercise</span>
            <span className="mono">polytechnic · portfolio</span>
          </div>

          <ul className="glance" aria-label="At a glance">
            {[["2022", "building since", ""], [String(gh.count), "original repos", ""], ["4", "versions of Cortex", ""], ["1", "year of user testing", ""], ["12", "sheets of evidence", ""]].map(([v, k]) => (
              <li key={k}><b className="display" data-count={v}>{v}</b><span className="mono">{k}</span></li>
            ))}
          </ul>

          <div className="cover__body">
            <div className="cover__left">
              <figure className="cover__photo">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/art/haziq.webp" alt="Haziq at his desk in an Asirive jacket" width={473} height={631} />
                <figcaption className="mono">FIG. 00 — the candidate, at his bench</figcaption>
              </figure>
              <Note className="cover__note">↑ that&apos;s me. the jacket is from my own startup.</Note>
            </div>

            <div className="cover__right">
              <ol className="toc">
                {SHEETS.slice(1).map((s) => (
                  <li key={s.id}><button onClick={() => go(s.id)}><span className="mono">{s.n}</span><span className="toc__t">{s.label}</span><i aria-hidden /><span className="mono toc__arrow">↘</span></button></li>
                ))}
              </ol>

              <div className="tblock" role="table" aria-label="Title block">
                <div><span className="mono">candidate</span><b>Haziq Shah</b></div>
                <div><span className="mono">school</span><b>Admiralty Secondary School</b></div>
                <div><span className="mono">focus</span><b>Engineering · AI · Assistive tech</b></div>
                <div><span className="mono">key work</span><b>Cortex — TKKYIA 2026 Merit</b></div>
                <div className="tblock__wide"><span className="mono">brief</span><b>Show aptitude and genuine interest, with evidence.</b></div>
                <div className="tblock__check">
                  <span className="mono">checked by</span>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="tblock__stamp" src="/art/head-wise.webp" alt="Cypher, Haziq's fox mascot, as a checked-by stamp" />
                </div>
              </div>
              <Note className="cover__hint">short on time? read sheet 03 ↘</Note>
            </div>
          </div>
        </Sheet>

        {/* ========== 02 STATEMENT ========== */}
        <Sheet id="statement" n="02" label="Statement" note="Why I build">
          <div className="stmt">
            <h2 className="stmt__h display chars" aria-label="Why I build">{split("Why I build")}</h2>
            <div className="stmt__body serif">
              <p className="rv">I started building because I wanted to understand how things work. I kept building because of what happened when they <mark className="hl">didn&apos;t</mark>.</p>
              <p className="rv">My first wearable for blind cane users <mark className="hl">failed its very first test</mark>. The users at SAVH said it was too noisy and too distracting, and they were right. So I went back, listened, and rebuilt it. Twice. That project, Cortex, went on to win a Merit at the Tan Kah Kee Young Inventors&apos; Award.</p>
              <p className="rv">Along the way I learned by building: embedded C on a bare microcontroller, edge AI on a Raspberry Pi, and an attempt to train my own language model that failed and taught me how to do research properly. I want to go to polytechnic to turn that hands-on curiosity into <mark className="hl">real engineering foundations</mark>, and to keep building things with people, for people.</p>
            </div>
            <aside className="stmt__margin">
              <Note>“listen” is the most important word on this sheet.</Note>
              <Dim label="3 versions · 1 year" />
              <Note className="note--b">see sheet 03 for proof ↓</Note>
              <div className="stmt__mini mono">
                <span>in one line</span>
                <b>I build hardware and software that helps people, I test it with them, and I&apos;m honest about what works.</b>
              </div>
            </aside>
          </div>
        </Sheet>

        {/* ========== 03 CASE STUDY ========== */}
        <Sheet id="case" n="03" label="Case study" note="Asirive Cortex · 2025 — now" className="case">
          <div className="case__intro">
            <h2 className="case__h display chars" aria-label="Cortex">{split("Cortex")}</h2>
            <p className="case__lede serif rv">{cortex.tagline}</p>
            <div className="case__stats rv">
              {[["~USD 156", "V3 PARTS COST"], ["USD 400–500", "V4 BUILD COST"], ["~0.6 s", "V4 FIRST SOUND"], ["1 YEAR", "SAVH SESSIONS"], ["97.7%", "V3 INTENT ROUTING"], ["Merit", "TKKYIA 2026"]].map(([v, k]) => <div key={k}><strong className="display">{v}</strong><span className="mono">{k}</span></div>)}
            </div>
          </div>

          <div className="case__pin">
            <div className="case__progress" aria-hidden><i /></div>
            <div className="case__track">
              <article className="panel">
                <span className="panel__n display">01</span>
                <h3 className="display">The problem</h3>
                <p>A white cane tells you about the ground in front of you. It can&apos;t tell you what&apos;s at head height, what the sign says, or which bus is pulling in.</p>
                <figure className="panel__fig">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/art/real/cortex-worn-user.webp" alt="A Cortex prototype being worn" loading="lazy" />
                  <figcaption className="mono">FIG. 03.1 — prototype on the wearer</figcaption>
                </figure>
              </article>
              <article className="panel">
                <span className="panel__n display">02</span>
                <h3 className="display">Listen first</h3>
                <p>A year of field sessions with the <mark className="hl">Singapore Association for the Visually Handicapped</mark>. Users tested every build and told us what was wrong. Every version changed because of them.</p>
                <figure className="panel__fig">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/art/savh-field-test.webp" alt="Field test of Cortex with a cane user at SAVH" loading="lazy" />
                  <figcaption className="mono">FIG. 03.2 — field session with SAVH</figcaption>
                </figure>
                <Note className="panel__note">this is where V1 died. good.</Note>
              </article>
              <article className="panel panel--iter">
                <span className="panel__n display">03</span>
                <h3 className="display">Iterate</h3>
                <ol className="iter">
                  {CORTEX_VERSIONS.map((v) => (
                    <li key={v.v} className={`iter--${v.status === "RETIRED" ? "dead" : v.status === "AWARD" ? "win" : "dev"}`}>
                      <b className="display">{v.v}</b>
                      <span className="mono">{v.hw}</span>
                      <p>{v.note}</p>
                    </li>
                  ))}
                </ol>
              </article>
              <article className="panel panel--result">
                <span className="panel__n display">04</span>
                <h3 className="display">Result</h3>
                <p>V3 runs local object detection on a Raspberry Pi 5 with a Hailo-8L accelerator, switches between indoor and outdoor modes, and guides users to live buses, for about <mark className="hl">USD 156 in parts</mark>, against USD 2,500+ for commercial alternatives.</p>
                <figure className="panel__fig panel__fig--dark">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/art/cortex-v3-hardware.webp" alt="Cortex V3 hardware: Raspberry Pi 5 enclosure and camera glasses" loading="lazy" />
                  <figcaption className="mono">FIG. 03.4 — V3 hardware</figcaption>
                </figure>
                <div className="panel__award">
                  <span className="rec__stamp display">MERIT</span>
                  <span className="mono">Tan Kah Kee Young Inventors&apos; Award 2026 · Student Category · team of three · I led the systems</span>
                </div>
              </article>
            </div>
          </div>
        </Sheet>

        {/* ========== 04 ENGINEERING DEPTH ========== */}
        <Sheet id="deep" n="04" label="Engineering depth" note="Cortex V4 · the rebuild">
          <h2 className="sec-h display chars" aria-label="Under the hood">{split("Under the hood")}</h2>
          <CortexDeep />
        </Sheet>

        {/* ========== 05 EXHIBITS ========== */}
        <Sheet id="exhibits" n="05" label="Exhibits" note="More evidence, different skills">
          <h2 className="sec-h display chars" aria-label="Exhibits">{split("Exhibits")}</h2>
          <div className="exs">
            {[
              { k: "B", pr: cyph, img: "/art/desktop-chat.webp", shows: ["systems design", "security", "integration"], line: "An AI companion that spans a desktop app, an Android app, a home server, Telegram and a robot arm.",
                specs: [["server", "Python · FastAPI · 24/7 at home"], ["apps", "one React UI in Tauri, Windows + Android"], ["security", "pinned TLS · revocable per-device tokens · rate limits"], ["memory", "capped Markdown notes, secrets filtered out"]],
                challenge: "A web view can't pin a certificate, so the Rust layer owns every network call." },
              { k: "C", pr: vectorm, img: "/art/desktop-arm.webp", shows: ["embedded C", "hardware bring-up", "protocols"], line: "Bare-metal firmware for a 6-joint arm on an STM32 microcontroller. No vendor libraries, no operating system.",
                specs: [["precision", "0.5 µs PWM steps = 0.068° per step"], ["motion", "1 kHz minimum-jerk profile, no overshoot"], ["link", "CRC-16 framing, sequence numbers, ACK/NAK"], ["size", "6,708 bytes of a 64 KB chip"]],
                challenge: "The board's pin map was undocumented, so I wrote a scanner that pulses each pin and asks which joint moved." },
              { k: "D", pr: nrpc, img: null, big: "NRPC", shows: ["real users", "reliability", "strict rules"], line: "The scoring system for a national robotics competition: teams, judges and admins, all live.",
                specs: [["scoring", "7 missions, up to 155 points, strict rule checks"], ["roles", "team / judge / admin access matrix"], ["safety net", "auto-backup every 5 min, last 50 kept"], ["stack", "React · TypeScript · Express · SQLite (WAL)"]],
                challenge: "One wrong rule means one wrong winner, so every mission's rules are enforced in code, not by hand." },
              { k: "E", pr: echo, img: "/art/real/echo.webp", shows: ["user empathy", "AI triage", "privacy"], line: "A fully anonymous feedback channel for students, replacing a clunky form, with a triage dashboard for student leaders.",
                specs: [["privacy", "zero identity tracking, by design"], ["triage", "AI sorts reports: infrastructure · strategic · noise"], ["flow", "urgent issues escalate to school leaders automatically"], ["stack", "React · Express · SQLite · Gemini"]],
                challenge: "Students won't report problems if they can be identified, so anonymity was the first requirement, not a feature." },
              { k: "F", pr: gcortex, img: null, big: "<$150", shows: ["rapid prototyping", "multimodal AI", "latency"], line: "A chest-worn camera on a Raspberry Pi 5 that answers questions about the scene in about 0.8 s. The bridge between Cortex V2 and V3.",
                specs: [["pipeline", "voice detect → speech-to-text → intent → vision → speech"], ["latency", "~800 ms end to end"], ["memory", "“where did I leave my keys?” using past frames"]],
                challenge: "Speed: turning off the model's internal reasoning for simple questions saved 200–500 ms." },
            ].map((e) => (
              <article key={e.k} className="ex">
                <header className="ex__head mono"><span>EXHIBIT {e.k}</span><span>{e.pr.year}</span></header>
                <div className={`ex__fig ${e.img ? "" : "ex__fig--stat"}`}>
                  {e.img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={e.img} alt={`${e.pr.name} screenshot`} loading="lazy" />
                  ) : (
                    <div className="ex__big display">{e.big}<span className="mono">{e.k === "D" ? "national robotics · 2026" : "wearable vision · prototype"}</span></div>
                  )}
                </div>
                <h3 className="display">{e.pr.name}</h3>
                <p className="ex__line">{e.line}</p>
                <dl className="ex__spec">{e.specs.map(([k, v]) => <div key={k}><dt className="mono">{k}</dt><dd>{v}</dd></div>)}</dl>
                <p className="ex__ch"><span className="mono">challenge I solved</span>{e.challenge}</p>
                <div className="ex__shows"><span className="mono">demonstrates</span>{e.shows.map((s) => <b key={s} className="mono">{s}</b>)}</div>
                {e.pr.repo && <a className="ex__link mono" href={e.pr.repo} target="_blank" rel="noreferrer">source ↗</a>}
              </article>
            ))}
          </div>
        </Sheet>

        {/* ========== 06 RESEARCH ========== */}
        <Sheet id="research" n="06" label="Research" note="Asirive Aether · a failure, documented">
          <h2 className="sec-h display chars" aria-label="A failure, documented">{split("A failure,")}<br />{split("documented.")}</h2>
          <Research />
        </Sheet>

        {/* ========== 07 PROCESS ========== */}
        <Sheet id="process" n="07" label="How I work" note="The method behind every project">
          <h2 className="sec-h display chars" aria-label="How I work">{split("How I work")}</h2>
          <Process />
        </Sheet>

        {/* ========== 08 TOOLBOX ========== */}
        <Sheet id="toolbox" n="08" label="Toolbox" note="Skills, and where I used them">
          <h2 className="sec-h display chars" aria-label="Toolbox">{split("Toolbox")}</h2>
          <Toolbox gh={gh} />
        </Sheet>

        {/* ========== 09 EVIDENCE MAP ========== */}
        <Sheet id="evidence" n="09" label="Evidence map" note="What each project proves">
          <h2 className="sec-h display chars" aria-label="Evidence map">{split("Evidence map")}</h2>
          <p className="sec-lede serif rv">Every claim on this page, traced back to work you can open and check.</p>
          <span className="ev__swipe mono">swipe the table →</span>
          <div className="ev" role="table" aria-label="Competencies against projects">
            <div className="ev__row ev__row--head" role="row">
              <span role="columnheader" className="mono">competency</span>
              {["Cortex", "Cyph", "VectorM", "NRPC", "Echo", "Aether"].map((c) => <span key={c} role="columnheader" className="mono">{c}</span>)}
            </div>
            {([
              ["Problem solving", [1, 1, 1, 1, 1, 1]],
              ["Electronics & hardware", [1, 1, 1, 0, 0, 0]],
              ["Programming", [1, 1, 1, 1, 1, 1]],
              ["AI & machine learning", [1, 1, 0, 0, 1, 1]],
              ["User-centred design", [1, 1, 0, 1, 1, 0]],
              ["Testing & measurement", [1, 0, 1, 1, 0, 1]],
              ["Security & privacy", [1, 1, 0, 1, 1, 0]],
              ["Research method", [1, 0, 0, 0, 0, 1]],
              ["Teamwork & leadership", [1, 0, 0, 1, 0, 0]],
              ["Writing it down", [1, 1, 1, 1, 1, 1]],
            ] as [string, number[]][]).map(([k, row]) => (
              <div className="ev__row" role="row" key={k}>
                <span role="rowheader" className="ev__k display">{k}</span>
                {row.map((on, i) => <span role="cell" key={i} className="ev__cell"><i className={`ev__dot ${on ? "on" : ""}`} aria-label={on ? "shown" : "not shown"} /></span>)}
              </div>
            ))}
          </div>
          <Note className="ev__note">Cortex shows up everywhere. That&apos;s the point of a flagship.</Note>
        </Sheet>

        {/* ========== 10 RECORD ========== */}
        <Sheet id="record" n="10" label="Record" note="Achievements & responsibilities">
          <h2 className="sec-h display chars" aria-label="Record">{split("Record")}</h2>
          <ol className="rec">
            {[
              { d: "2026", t: "Tan Kah Kee Young Inventors' Award — Merit", b: "Student Category, for Cortex V3. Team of three from Admiralty Secondary; I led the systems.", s: "MERIT" },
              { d: "2025 — 26", t: "A year of field sessions with SAVH", b: "Regular user testing with the Singapore Association for the Visually Handicapped.", s: "FIELD" },
              { d: "2026", t: "NRPC 2026 competition platform", b: "Built and ran the scoring system for a national robotics competition.", s: "LIVE" },
              { d: "2026", t: "Cortex V4: on-device rebuild", b: "Lead engineering on a ground-up rebuild with our own inference engine, now in alpha.", s: "BUILDING" },
              { d: "2026", t: "Project Echo", b: "An anonymous student feedback and triage system for school leaders.", s: "BUILT" },
              { d: "2026", t: "Build with Gemini XPRIZE", b: "Entered Copartner, an ambient AI assistant for creative work.", s: "ENTRY" },
              { d: "2026", t: "Aether research write-up", b: "Published an honest negative result on a 187M-parameter model, with the debugging log.", s: "PUBLISHED" },
              { d: "ongoing", t: "Founder, Asirive", b: "Started a small venture to carry Cortex and its sister projects forward.", s: "FOUNDED" },
              { d: "ongoing", t: "HackerOne security researcher", b: "Finding and reporting vulnerabilities responsibly.", s: "ACTIVE" },
            ].map((r) => (
              <li key={r.t} className="rec__row rv">
                <span className="rec__d mono">{r.d}</span>
                <div><h3 className="display">{r.t}</h3><p>{r.b}</p></div>
                <span className="rec__stamp display">{r.s}</span>
              </li>
            ))}
          </ol>
        </Sheet>

        {/* ========== 11 REFLECTION ========== */}
        <Sheet id="reflection" n="11" label="Reflection" note="What failing taught me">
          <h2 className="sec-h display chars" aria-label="Reflection">{split("Reflection")}</h2>
          <div className="lessons">
            {[
              ["Listen before you build.", "V1 failed because I built what I imagined users needed. V2 worked because I asked them first. I now start every project by talking to the people who will use it."],
              ["Constraints are a design tool.", "A tight parts budget and one graphics card forced simpler, better decisions than unlimited resources would have."],
              ["Finish, then improve.", "A rough version in a real user's hands taught me more than another month of polishing alone. Ship, test, rebuild."],
              ["Know when to stop.", "Aether taught me that fixing bugs one by one isn't progress if the design is the problem. Archiving it with an honest write-up was the right call, and the method carries into everything I build now."],
            ].map(([t, b], i) => (
              <article className="lesson" key={t}>
                <span className="lesson__n display" aria-hidden>{i + 1}</span>
                <div className="rv"><h3 className="serif">{t}</h3><p>{b}</p></div>
              </article>
            ))}
          </div>
        </Sheet>

        {/* ========== 12 NEXT ========== */}
        <Sheet id="next" n="12" label="What's next" note="Why polytechnic">
          <h2 className="sec-h display chars" aria-label="What's next">{split("What's next")}</h2>
          <div className="nx">
            <div className="nx__col rv">
              <span className="mono nx__k">what I want to learn</span>
              <ul>
                <li>Proper foundations: circuits, control systems, data structures, the maths behind machine learning.</li>
                <li>Working in larger teams on projects with real clients and real deadlines.</li>
                <li>Industry practice: testing, documentation, safety, and building things that last.</li>
              </ul>
            </div>
            <div className="nx__col rv">
              <span className="mono nx__k">what I bring</span>
              <ul>
                <li>Years of hands-on building, across hardware and software.</li>
                <li>The habit of testing with real users, early and often.</li>
                <li>Persistence: four versions of Cortex, and counting.</li>
                <li>Honesty about results, including the ones that didn&apos;t work.</li>
              </ul>
            </div>
          </div>

          <div className="sign">
            <div className="sign__block">
              <span className="mono">signed</span>
              <span className="sign__name hand">Haziq Shah</span>
              <span className="sign__line" aria-hidden />
            </div>
            <div className="sign__co">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="sign__stamp" src="/art/head-thankful.webp" alt="Cypher stamp" loading="lazy" />
              <span className="mono">co-signed, Cypher (mascot)</span>
            </div>
          </div>

          <div className="contact rv">
            {email && <a href={email.href} className="contact__main"><span className="mono">get in touch</span><strong className="display">{email.handle}</strong></a>}
            <div className="contact__links mono">
              {ghLink && <a href={ghLink.href} target="_blank" rel="noreferrer">github ↗</a>}
              {cortex.live && <a href={cortex.live} target="_blank" rel="noreferrer">cortex ↗</a>}
              <a href="/">full portfolio ↗</a>
            </div>
          </div>
        </Sheet>

        <footer className="eae-end mono">
          <span>END OF DRAWING SET</span>
          <span>{TOTAL} SHEETS · DRAWN BY H. SHAH</span>
          <button onClick={() => go("title")}>back to sheet 01 ↑</button>
        </footer>
      </main>
    </div>
  );
}
