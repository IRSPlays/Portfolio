"use client";
import { useEffect, useRef, useState } from "react";
import { getLetter, openLetter, photoUrl, LetterApiError, type FullLetter, type LetterMeta } from "@/lib/letter/client";
import { docStats } from "@/lib/letter/doc";
import { formatDate } from "@/lib/letter/time";
import Envelope from "./Envelope";
import { reducedMotion } from "./bits";

type Props = { id: string; onBack: () => void; onOpened: (d: Required<FullLetter>) => void; onError: (msg: string) => void };

// The unsealing: crack (wax chips), flap, letter rises, envelope drops away, then the read view.
export default function Open({ id, onBack, onOpened, onError }: Props) {
  const [meta, setMeta] = useState<LetterMeta | null>(null);
  const [stage, setStage] = useState("");
  const [chips, setChips] = useState<{ a: number; d: number; r: number; t: number }[]>([]);
  const data = useRef<Required<FullLetter> | null>(null);
  const done = useRef(false);
  const animDone = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (f: () => void, ms: number) => { timers.current.push(setTimeout(f, ms)); };

  useEffect(() => {
    getLetter(id).then(({ letter }) => {
      if (letter.state === "opened") return onOpenedOnce();
      if (letter.state !== "ready") return onError("not yet. no peeking.");
      setMeta(letter);
    }).catch(() => onError("couldn't reach your letters"));
    const t = timers.current;
    return () => t.forEach(clearTimeout);
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Called when both the request and the animation are finished (or skipped).
  function finish() {
    if (done.current || !data.current || !animDone.current) return;
    done.current = true;
    onOpened(data.current);
  }
  function onOpenedOnce() {
    openLetter(id).then((d) => { data.current = d; animDone.current = true; finish(); }).catch(() => onError("couldn't open it"));
  }

  function begin() {
    if (stage || !meta) return;
    openLetter(id).then((d) => {
      data.current = d;
      for (const pid of docStats(d.doc).photoIds) { const img = new Image(); img.src = photoUrl(pid); }
      finish();
    }).catch((e) => {
      timers.current.forEach(clearTimeout);
      onError(e instanceof LetterApiError && e.status === 403 ? "not yet. no peeking." : "couldn't open it. try again.");
    });
    if (reducedMotion()) { setStage("o4"); later(() => { animDone.current = true; finish(); }, 300); return; }
    setChips(Array.from({ length: 14 }, () => ({ a: Math.random() * Math.PI * 2, d: 60 + Math.random() * 90, r: Math.random() * 360, t: 900 + Math.random() * 500 })));
    setStage("o1");
    later(() => setStage("o1 o2"), 700);
    later(() => setStage("o1 o2 o3"), 1600);
    later(() => setStage("o1 o2 o3 o4"), 2900);
    later(() => { animDone.current = true; finish(); }, 3700);
  }
  const skip = () => { if (!stage) return; timers.current.forEach(clearTimeout); animDone.current = true; setStage("o1 o2 o3 o4"); finish(); };

  return (
    <section className="lt-screen lt-open-screen" onClick={skip}>
      <div className="lt-topbar lt-fixed"><button className="lt-ghost" onClick={(e) => { e.stopPropagation(); onBack(); }}>← letters</button><span /></div>
      {meta && (
        <div className={`lt-open-stage ${stage}`}>
          <div className="lt-open-k lt-mono">✦ ready to open ✦</div>
          <button className="lt-open-env" aria-label="Open the letter" onClick={(e) => { e.stopPropagation(); begin(); }}>
            <Envelope state={stage ? "sealed" : "ready"} label={meta.title || "Untitled"} tilt={-2} width={460} />
          </button>
          <div className="lt-chips" aria-hidden>
            {chips.map((c, i) => (
              <i key={i} style={{ ["--x" as string]: `${Math.cos(c.a) * c.d}px`, ["--y" as string]: `${Math.sin(c.a) * c.d + 80}px`, ["--rot" as string]: `${c.r}deg`, animationDuration: `${c.t}ms` }} />
            ))}
          </div>
          <div className="lt-open-h">
            <div className="t">sealed {formatDate(meta.sealedAt ?? meta.createdAt, meta.revealTz ?? undefined)}</div>
            <div className="m lt-mono">{stage ? "tap to skip" : "tap the seal"}</div>
          </div>
        </div>
      )}
    </section>
  );
}
