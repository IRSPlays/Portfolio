"use client";
import { useEffect, useState } from "react";
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Boot from "./Boot";
import Cursor from "./Cursor";
import Companion from "./Companion";
import ProgressWire from "./ProgressWire";
import Nav from "./Nav";
import Konami from "./Konami";
import { prefersReducedMotion } from "@/lib/bus";

gsap.registerPlugin(ScrollTrigger);

declare global {
  interface Window { __lenis?: Lenis }
}

export default function Shell({ children }: { children: React.ReactNode }) {
  const [booted, setBooted] = useState(false);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.95, touchMultiplier: 1.4 });
    window.__lenis = lenis;
    lenis.on("scroll", ScrollTrigger.update);
    const raf = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    return () => { gsap.ticker.remove(raf); lenis.destroy(); window.__lenis = undefined; };
  }, []);

  useEffect(() => {
    const l = window.__lenis;
    if (!booted) { l?.stop(); document.documentElement.style.overflow = "hidden"; }
    else { l?.start(); document.documentElement.style.overflow = ""; requestAnimationFrame(() => ScrollTrigger.refresh()); }
  }, [booted]);

  // Lazy backgrounds: any [data-bg] element gets its image only when it comes within ~1 screen of the viewport.
  useEffect(() => {
    const els = document.querySelectorAll<HTMLElement>("[data-bg]");
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = e.target as HTMLElement;
        el.style.backgroundImage = `url(${el.dataset.bg})`;
        io.unobserve(el);
      }
    }, { rootMargin: "50% 0px" });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <>
      <Boot onDone={() => setBooted(true)} />
      <div className="grain" aria-hidden />
      <Cursor />
      <ProgressWire />
      <Nav />
      <main id="main" data-booted={booted ? "1" : "0"}>{children}</main>
      <Companion booted={booted} />
      <Konami />
    </>
  );
}
