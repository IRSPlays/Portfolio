"use client";
import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { blip, setSound } from "@/lib/bus";

const ITEMS = [
  { id: "top", n: "00", label: "Home" },
  { id: "halves", n: "01", label: "Two Halves" },
  { id: "cyph", n: "02", label: "Cyph" },
  { id: "work", n: "03", label: "Workbench" },
  { id: "lineage", n: "04", label: "Lineage" },
  { id: "belt", n: "05", label: "Utility Belt" },
  { id: "archive", n: "06", label: "Archive" },
  { id: "graveyard", n: "07", label: "Graveyard" },
  { id: "fox", n: "08", label: "The Fox" },
  { id: "log", n: "09", label: "Log" },
  { id: "contact", n: "10", label: "Send a Signal" },
];

export function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  if (window.__lenis) window.__lenis.scrollTo(el, { offset: 0, duration: 1.6 });
  else el.scrollIntoView({ behavior: "smooth" });
}

export default function Nav() {
  const [open, setOpen] = useState(false);
  const [sound, setS] = useState(false);
  const [hidden, setHidden] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const pending = useRef<string | null>(null);
  const [menuSeen, setMenuSeen] = useState(false);

  useEffect(() => {
    let last = scrollY;
    const onScroll = () => { setHidden(scrollY > last && scrollY > 400); last = scrollY; };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // one timeline, played forward to open and reversed to close, so closing is the opening in reverse
  useEffect(() => {
    const m = menu.current!;
    const origin = () => {
      const r = btn.current?.getBoundingClientRect();
      return r ? `${r.left + r.width / 2}px ${r.top + r.height / 2}px` : "calc(100% - 60px) 44px";
    };
    const ctx = gsap.context(() => {
      tl.current = gsap.timeline({
        paused: true,
        onReverseComplete: () => {
          gsap.set(m, { visibility: "hidden" });
          const id = pending.current; pending.current = null;
          if (id) scrollToId(id);
        },
      })
        .set(m, { visibility: "visible" })
        .fromTo(m, { clipPath: () => `circle(0% at ${origin()})` }, { clipPath: () => `circle(150% at ${origin()})`, duration: 1.25, ease: "power3.inOut" })
        .fromTo(".menu__bg", { scale: 1.12, opacity: 0 }, { scale: 1, opacity: 0.16, duration: 1.4, ease: "power2.out" }, 0.1)
        .fromTo(".menu__item", { y: 46, opacity: 0, rotate: 1.5 }, { y: 0, opacity: 1, rotate: 0, duration: 0.9, ease: "power3.out", stagger: 0.05 }, 0.45)
        .fromTo(".menu__foot", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.7, ease: "power2.out" }, 0.9);
    }, m);
    return () => ctx.revert();
  }, []);

  useEffect(() => {
    const t = tl.current;
    if (t) {
      if (open) { t.invalidate(); t.timeScale(1).play(); }
      else if (t.progress() > 0) t.timeScale(1.15).reverse();
    }
    if (open) setMenuSeen(true);
    if (open) window.__lenis?.stop(); else window.__lenis?.start();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <header className={`nav ${hidden && !open ? "is-hidden" : ""}`}>
        <button className="nav__brand" onClick={() => scrollToId("top")} data-mood="smirk" data-say="That's us.">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/art/cypher-idle.webp" alt="" width={28} height={30} />
          <span className="display">HAZIQ<i>·</i>CYPHERR</span>
        </button>
        <div className="nav__right">
          <button
            className={`nav__sound mono ${sound ? "on" : ""}`}
            onClick={() => { const n = !sound; setS(n); setSound(n); if (n) setTimeout(() => blip("chirp"), 30); }}
            aria-pressed={sound}
          >
            <span className="nav__eq"><i /><i /><i /><i /></span>
            {sound ? "SOUND ON" : "SOUND OFF"}
          </button>
          <button ref={btn} className={`nav__menu ${open ? "open" : ""}`} onClick={() => { setOpen(!open); blip("tick"); }} aria-expanded={open} aria-controls="menu">
            <span className="nav__menulbl mono" aria-hidden>
              <span>INDEX</span><span>CLOSE</span>
            </span>
            <span className="sr-only">{open ? "Close index" : "Open index"}</span>
            <span className="nav__burger"><i /><i /></span>
          </button>
        </div>
      </header>

      <div id="menu" className="menu" ref={menu} aria-hidden={!open}>
        <div className="menu__bg" style={menuSeen ? { backgroundImage: "url(/art/wallpaper-sm.webp)" } : undefined} />
        <nav className="menu__list">
          {ITEMS.map((it) => (
            <button
              key={it.id}
              className="menu__item"
              onClick={() => { pending.current = it.id; setOpen(false); }}
              onMouseEnter={() => blip("tick")}
              tabIndex={open ? 0 : -1}
            >
              <span className="menu__n mono">{it.n}</span>
              <span className="menu__label display">{it.label}</span>
            </button>
          ))}
        </nav>
        <div className="menu__foot mono">
          <span>failing with honour since 2022</span>
          <span>↑↑↓↓←→←→BA</span>
        </div>
      </div>
    </>
  );
}
