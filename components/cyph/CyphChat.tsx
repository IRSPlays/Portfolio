"use client";
import { useEffect, useRef, useState } from "react";
import { blip, setMood } from "@/lib/bus";

// A canned conversation that behaves like the real app: listen face while you "type",
// talk face + streamed reply, mood tag drives the face, then back to idle.
const SCRIPT: { q: string; a: string; mood: "happy" | "smug" | "thinking" | "excited" }[] = [
  { q: "plan my day", mood: "thinking", a: "Okay. 09:00 Cortex V4 enclosure print. 13:00 Aether eval run (don't touch the GPU). 16:30 study block, chemistry is due. I left 40 minutes for when the printer inevitably fails. [mood: thinking]" },
  { q: "are you a fox or a robot?", mood: "smug", a: "Yes. Fox on the outside, FastAPI on the inside, six servo joints when I'm feeling physical. [mood: smug]" },
  { q: "wave the arm", mood: "excited", a: "[turn right 40] [grip open] [wave] ...there. Imagine that, but in real life, on a desk, slightly too fast. [mood: excited]" },
  { q: "what do you remember about me?", mood: "happy", a: "You like building things at 3am, you name every bug a 'renovation', and you have never once closed all your browser tabs. All stored locally, never on someone else's cloud. [mood: happy]" },
  { q: "tell me a secret", mood: "smug", a: "The pinned TLS cert has a fingerprint. I am not telling you the fingerprint. That's the whole point. [mood: smug]" },
];

type Msg = { who: "you" | "cyph"; text: string };

export default function CyphChat() {
  const [log, setLog] = useState<Msg[]>([{ who: "cyph", text: "hey. I'm Cyph, Cypher with a body. ask me something ↓" }]);
  const [face, setFace] = useState<"idle" | "listen" | "talk">("idle");
  const [busy, setBusy] = useState(false);
  const [used, setUsed] = useState<number[]>([]);
  const timers = useRef<number[]>([]);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => { logRef.current?.scrollTo({ top: 99999, behavior: "smooth" }); }, [log]);

  const ask = (i: number) => {
    if (busy) return;
    const s = SCRIPT[i];
    setBusy(true); setUsed((u) => [...u, i]);
    setFace("listen");
    setLog((l) => [...l, { who: "you", text: s.q }, { who: "cyph", text: "" }]);
    const T = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
    T(() => {
      setFace("talk");
      let k = 0;
      const id = window.setInterval(() => {
        k += 2 + Math.floor(Math.random() * 3);
        setLog((l) => { const c = [...l]; c[c.length - 1] = { who: "cyph", text: s.a.slice(0, k) }; return c; });
        if (k % 3 === 0) blip("type");
        if (k >= s.a.length) {
          clearInterval(id); setFace("idle"); setBusy(false);
          setMood({ mood: s.mood === "smug" ? "smirk" : s.mood === "thinking" ? "locked-in" : s.mood, say: "that's my body double. we share a brain. mostly.", ttl: 2200 });
        }
      }, 28);
    }, 750);
  };

  const render = (t: string) =>
    t.split(/(\[[^\]]+\])/g).map((part, i) => (part.startsWith("[") ? <span key={i} className="tag mono">{part}</span> : part));

  return (
    <div className="cchat" data-mood="locked-in" data-say="go on, talk to him.">
      <div className="cchat__face">
        <div className="cchat__screen">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img loading="lazy" decoding="async" src={`/art/cypher-${face}.webp`} alt={`Cyph's pixel face, ${face}`} className="px" />
          <span className="cchat__scan" />
        </div>
        <div className="cchat__status mono">
          <span className={`led ${face}`} /> {face === "idle" ? "idle // listening for “hey cyph”" : face === "listen" ? "vad: speech detected" : "streaming reply…"}
        </div>
      </div>

      <div className="cchat__panel">
        <div className="cchat__bar mono"><span>cyph core</span><span>pinned-tls ✓</span><span>qwen local · gemini fallback</span></div>
        <div className="cchat__log" ref={logRef}>
          {log.map((m, i) => (
            <div key={i} className={`cmsg cmsg--${m.who} ${i === log.length - 1 && m.who === "cyph" ? "latest" : ""}`}>
              {m.who === "cyph" ? <p className="serif">{render(m.text)}{busy && i === log.length - 1 && <span className="caret" />}</p> : <p className="mono">{m.text}</p>}
            </div>
          ))}
        </div>
        <div className="cchat__chips">
          {SCRIPT.map((s, i) => (
            <button key={s.q} className={`cchip mono ${used.includes(i) ? "used" : ""}`} onClick={() => ask(i)} disabled={busy}>{s.q}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
