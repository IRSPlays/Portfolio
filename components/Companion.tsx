"use client";
import { useEffect, useRef, useState } from "react";
import { MOODS, type Mood } from "@/lib/data";
import { blip, type MoodEvent } from "@/lib/bus";

const line = (m: Mood) => MOODS.find((x) => x.id === m)?.line ?? "";

// Cypher lives in the bottom-right corner and reacts to what you do.
export default function Companion({ booted }: { booted: boolean }) {
  const [mood, setMoodState] = useState<Mood>("base");
  const [say, setSay] = useState<string>("");
  const [open, setOpen] = useState(false);
  const [pets, setPets] = useState(0);
  const [seen, setSeen] = useState<Mood[]>(["base"]);
  const [shown, setShown] = useState<Mood>("base");
  const loaded = useRef<Set<Mood>>(new Set());
  useEffect(() => {
    setSeen((s) => (s.includes(mood) ? s : [...s, mood]));
    if (loaded.current.has(mood)) setShown(mood);
  }, [mood]);
  const onHeadLoad = (id: Mood) => { loaded.current.add(id); if (id === mood) setShown(id); };
  const lock = useRef({ until: 0, priority: 0 });
  const sayTimer = useRef<number>(0);
  const idleTimer = useRef<number>(0);
  const sleeping = useRef(false);
  const clicks = useRef<number[]>([]);
  const rootRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLButtonElement>(null);

  // When the footer's pad is on screen, glide from the corner into it (and back out when it leaves).
  useEffect(() => {
    if (!booted) return;
    const root = rootRef.current, head = headRef.current, dock = document.getElementById("foot-dock");
    const pad = dock?.querySelector<HTMLElement>(".foot__pad");
    if (!root || !head || !dock || !pad) return;
    let docked = false, p = 0, raf = 0, last = 0;
    const tick = (t: number) => {
      const dt = last ? Math.min(0.1, (t - last) / 1000) : 0.016; last = t;
      p += ((docked ? 1 : 0) - p) * (1 - Math.exp(-dt / 0.22)); // ~0.7s glide regardless of frame rate
      if (Math.abs((docked ? 1 : 0) - p) < 0.002) p = docked ? 1 : 0;
      // where the head would sit in the corner (root is anchored bottom-right, head is its last child)
      const rr = root.getBoundingClientRect();
      const m = new DOMMatrixReadOnly(getComputedStyle(root).transform);
      const hx = rr.right - m.m41 - head.offsetWidth / 2, hy = rr.bottom - m.m42 - head.offsetHeight / 2;
      const d = pad.getBoundingClientRect();
      const tx = (d.left + d.width / 2 - hx) * p, ty = (d.top + d.height / 2 - hy) * p;
      const s = 1 + (d.width * 0.92 / head.offsetWidth - 1) * p;
      root.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;
      root.style.setProperty("--dock-s", s.toFixed(3));
      root.classList.toggle("is-docked", p > 0.5);
      dock.classList.toggle("is-home", p > 0.95);
      raf = docked || p > 0 ? requestAnimationFrame(tick) : 0;
      if (!raf) last = 0;
    };
    // docked while at least half the pad is inside the viewport
    const check = () => {
      const d = pad.getBoundingClientRect();
      const vis = Math.max(0, Math.min(d.bottom, innerHeight) - Math.max(d.top, 0)) / Math.max(1, d.height);
      const next = vis >= 0.5;
      if (next !== docked) docked = next;
      if (!raf && (docked || p > 0)) { last = 0; raf = requestAnimationFrame(tick); }
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => { window.removeEventListener("scroll", check); window.removeEventListener("resize", check); cancelAnimationFrame(raf); root.style.transform = ""; };
  }, [booted]);

  const apply = (e: MoodEvent) => {
    const now = performance.now();
    const p = e.priority ?? 1;
    if (now < lock.current.until && p < lock.current.priority) return;
    lock.current = { until: now + (e.ttl ?? 2600), priority: p };
    setMoodState(e.mood);
    const text = e.say ?? line(e.mood);
    if (text) {
      setSay(text); setOpen(true);
      window.clearTimeout(sayTimer.current);
      sayTimer.current = window.setTimeout(() => setOpen(false), Math.max(2200, text.length * 55));
    }
  };

  useEffect(() => {
    if (!booted) return;
    const t = window.setTimeout(() => apply({ mood: "happy", say: "Oh hey. I'm Cypher. Click me if you need anything :3", ttl: 4000 }), 900);

    const onMood = (e: Event) => apply((e as CustomEvent<MoodEvent>).detail);
    window.addEventListener("cypher:mood", onMood);

    // hover reactions: any element with data-mood
    let lastHover: Element | null = null;
    const over = (e: PointerEvent) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>("[data-mood]");
      if (!el || el === lastHover) return;
      lastHover = el;
      apply({ mood: el.dataset.mood as Mood, say: el.dataset.say, ttl: 1800, priority: 1 });
    };
    window.addEventListener("pointerover", over, { passive: true });

    // section reactions
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        const el = en.target as HTMLElement;
        apply({ mood: el.dataset.sectionMood as Mood, say: el.dataset.sectionSay, ttl: 3200, priority: 2 });
      }
    }, { threshold: 0.35 });
    document.querySelectorAll("[data-section-mood]").forEach((s) => io.observe(s));

    // scroll speed → panic; idle → sleep; bottom → smirk
    let lastY = scrollY, lastT = performance.now(), panicAt = 0, endShown = false;
    const wake = () => {
      if (sleeping.current) { sleeping.current = false; apply({ mood: "puzzled", say: "huh? oh. I'm up. I'm up.", ttl: 1800, priority: 3 }); }
      window.clearTimeout(idleTimer.current);
      idleTimer.current = window.setTimeout(() => {
        sleeping.current = true;
        apply({ mood: "exhausted", say: "zzz… pain first, rest later… zzz", ttl: 999999, priority: 3 });
      }, 32000);
    };
    const onScroll = () => {
      const now = performance.now();
      const v = Math.abs(scrollY - lastY) / Math.max(1, now - lastT);
      lastY = scrollY; lastT = now;
      if (v > 9 && now - panicAt > 4000) { panicAt = now; apply({ mood: "panic", say: "WAIT. SLOW DOWN. I'M READING.", ttl: 1600, priority: 2 }); }
      if (!endShown && innerHeight + scrollY >= document.documentElement.scrollHeight - 40) {
        endShown = true; apply({ mood: "smirk", say: "You read the whole thing. Respect.", ttl: 4000, priority: 3 });
      }
      wake();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", wake, { passive: true });
    window.addEventListener("keydown", wake);
    wake();

    return () => {
      window.clearTimeout(t);
      window.removeEventListener("cypher:mood", onMood);
      window.removeEventListener("pointerover", over);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", wake);
      window.removeEventListener("keydown", wake);
      io.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booted]);

  const pet = () => {
    const now = performance.now();
    clicks.current = [...clicks.current.filter((c) => now - c < 1500), now];
    setPets((p) => p + 1);
    blip("boop");
    if (clicks.current.length >= 6) apply({ mood: "cooked", say: "OKAY. okay. i've been pet enough. (lies)", ttl: 2500, priority: 4 });
    else if (clicks.current.length >= 3) apply({ mood: "excited", say: "pets!! more pets!!", ttl: 1500, priority: 4 });
    else apply({ mood: "happy", say: ["*ear twitch*", "purr.exe running", "hehe :3", "*tail wag intensifies*"][Math.floor(Math.random() * 4)], ttl: 1500, priority: 4 });
  };

  if (!booted) return null;
  return (
    <div ref={rootRef} className={`companion ${open ? "is-talking" : ""}`} data-mood-current={mood}>
      <div className="companion__bubble hand" role="status" aria-live="polite">
        {say}
        {pets > 0 && <span className="companion__pets mono">pets: {pets}</span>}
      </div>
      <button ref={headRef} className="companion__head" onClick={pet} aria-label="Pet Cypher" data-cursor="pet">
        <span className="companion__glow" />
        {MOODS.filter((m) => seen.includes(m.id)).map((m) => (
          // heads load the first time a mood is used, then crossfade
          // eslint-disable-next-line @next/next/no-img-element
          <img key={m.id} src={`/art/head-${m.id}.webp`} alt="" className={m.id === shown ? "on" : ""} draggable={false} decoding="async" onLoad={() => onHeadLoad(m.id)} />
        ))}
      </button>
    </div>
  );
}
