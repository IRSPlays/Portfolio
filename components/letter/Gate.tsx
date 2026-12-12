"use client";
import { useRef, useState } from "react";
import CypherMark from "@/components/CypherMark";
import { login, LetterApiError } from "@/lib/letter/client";

export default function Gate({ onIn }: { onIn: () => void }) {
  const [pw, setPw] = useState("");
  const [hint, setHint] = useState("");
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const field = useRef<HTMLFormElement>(null);

  const shake = (msg: string) => {
    setHint(msg);
    const f = field.current!;
    f.classList.remove("shake"); void f.offsetWidth; f.classList.add("shake");
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!pw || busy) return shake("the password");
    setBusy(true);
    try {
      await login(pw);
      setLeaving(true);
      setTimeout(onIn, 850);
    } catch (err) {
      setBusy(false);
      const s = err instanceof LetterApiError ? err.status : 0;
      shake(s === 401 ? "not quite" : s === 429 ? "too many tries, wait a bit" : s === 0 ? "you're offline" : "something went wrong");
    }
  }

  return (
    <section className="lt-screen lt-center">
      <div className={`lt-gate${leaving ? " leaving" : ""}`}>
        <CypherMark decorative />
        <div className="lt-gate-kicker lt-mono">a private place</div>
        <h1 className="lt-gate-title">
          <span style={{ animationDelay: ".2s" }}>for</span> <span style={{ animationDelay: ".45s" }}>future</span> <span style={{ animationDelay: ".7s" }}>me</span>
        </h1>
        <form className="lt-field" ref={field} onSubmit={submit} autoComplete="off">
          <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="the password" aria-label="Password" autoFocus disabled={busy} />
          <div className="lt-ink" />
        </form>
        <div className="lt-gate-hint lt-mono" role="status">{hint || " "}</div>
      </div>
    </section>
  );
}
