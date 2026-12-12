"use client";
import { useEffect, useRef, useState } from "react";
import { getLetter, addPostscript, LetterApiError, type FullLetter, type Postscript } from "@/lib/letter/client";
import { formatAgo, formatDate } from "@/lib/letter/time";
import DocView from "./DocView";
import { useNow } from "./bits";

type Props = { id: string; skew: number; initial: Required<FullLetter> | null; onBack: () => void };
const STEP = 420;

export default function Read({ id, skew, initial, onBack }: Props) {
  const [data, setData] = useState<Required<FullLetter> | null>(initial);
  const [ps, setPs] = useState<Postscript[]>(initial?.postscripts ?? []);
  const [fresh, setFresh] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [lines, setLines] = useState(0);
  const [tick, setTick] = useState(0);
  const reveal = useRef(!!initial).current;
  const now = useNow(skew, 60_000);

  useEffect(() => {
    if (initial) return;
    getLetter(id).then((d) => {
      if (!d.doc) return onBack();
      setData({ letter: d.letter, doc: d.doc, postscripts: d.postscripts ?? [] });
      setPs(d.postscripts ?? []);
    }).catch(() => onBack());
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Header, body lines, sign-off and P.S. arrive one after another on the first reading.
  const late = reveal ? 300 + (2 + lines) * STEP : 0;
  useEffect(() => {
    if (!reveal || !lines) return;
    const ts = [setTimeout(() => setTick(1), 300), setTimeout(() => setTick(2), 300 + STEP), setTimeout(() => setTick(3), late), setTimeout(() => setTick(4), late + STEP)];
    return () => ts.forEach(clearTimeout);
  }, [reveal, lines, late]);
  const at = (n: number) => (!reveal || tick >= n ? " in" : "");

  const send = async () => {
    const t = text.trim();
    if (!t || busy) return;
    setBusy(true); setErr("");
    try {
      const { postscript } = await addPostscript(id, t);
      setPs((p) => [...p, postscript]); setFresh(postscript.id); setText("");
    } catch (e) {
      setErr(e instanceof LetterApiError && e.status === 0 ? "you're offline. it'll need a connection." : "couldn't add it. try again.");
    } finally { setBusy(false); }
  };

  if (!data) return <section className="lt-screen lt-center"><div className="lt-spinner" aria-label="loading" /></section>;
  const l = data.letter;
  return (
    <section className="lt-screen lt-read-screen">
      <div className="lt-topbar">
        <button className="lt-ghost" onClick={onBack}>← letters</button>
        <span className="lt-mono lt-dim">{l.openedAt ? `opened ${formatAgo(l.openedAt, now)}` : ""}</span>
      </div>
      <div className="lt-desk">
        <article className={`lt-sheet in lt-read${reveal ? " lt-reveal" : ""}`}>
          <div className={`lt-ago lt-mono ln${at(1)}`}><i />written {formatDate(l.createdAt)} · {formatAgo(l.createdAt, now)}</div>
          <h1 className={`lt-title lt-title-read ln${at(2)}`}>{l.title || "Untitled"}</h1>
          <div className="lt-body">
            <DocView doc={data.doc} reveal={reveal} start={300 + 2 * STEP} step={STEP} onLines={setLines} />
            <div className={`lt-signoff ln${at(3)}`}>with love,<span className="lt-sig-read">{l.signature || "me"}</span></div>
          </div>
        </article>
        <div className={`lt-ps-wrap${reveal ? " lt-reveal" : ""}`}>
          {ps.map((p) => (
            <div key={p.id} className={`lt-ps ln${at(4)}${p.id === fresh ? " just" : ""}`}>
              <div className="d">P.S. · written {formatDate(p.createdAt)}</div>
              <p>{p.text}</p>
            </div>
          ))}
          <div className={`lt-ps new ln${at(4)}`}>
            <div className="d">add a P.S. · today</div>
            <textarea className="lt-ps-input" value={text} maxLength={4000} rows={2} placeholder="write back to them…" aria-label="Add a P.S."
              onChange={(e) => { setText(e.target.value); e.target.style.height = "auto"; e.target.style.height = `${e.target.scrollHeight}px`; }}
              onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void send(); }} />
            <div className="lt-ps-row">
              {err ? <span className="lt-ps-err">{err}</span> : <span className="lt-mono lt-faint">once added, it stays</span>}
              <button className="lt-cta lt-cta-sm" onClick={send} disabled={!text.trim() || busy}>{busy ? "adding…" : "add P.S."}</button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
