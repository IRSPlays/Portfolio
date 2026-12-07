"use client";
import { useState } from "react";
import CypherMark from "@/components/CypherMark";
import { api } from "@/lib/chat/api";

export default function Gate({ onUnlock }: { onUnlock: () => void }) {
  const [pw, setPw] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [shake, setShake] = useState(0);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pw || busy) return;
    setBusy(true); setErr("");
    try {
      const r = await api.unlock(pw);
      if (r === "ok") return onUnlock();
      setErr(r === "limited" ? "too many tries — wait a few minutes" : "nope, that's not it");
      setShake((n) => n + 1); setPw("");
    } catch { setErr("can't reach the chat server right now"); }
    finally { setBusy(false); }
  };
  return (
    <main className="ch-center">
      <form key={shake} className={`ch-gate ${shake ? "is-shake" : ""}`} onSubmit={submit}>
        <img className="ch-gate-fox" src="/wallpaper/assets/chibi.webp" alt="" width={140} height={140} />
        <CypherMark className="ch-gate-mark" decorative />
        <p className="ch-gate-note">friends only ✦</p>
        <label className="ch-field">
          <span className="sr-only">Password</span>
          <input type="password" autoComplete="current-password" placeholder="password" value={pw} autoFocus
            onChange={(e) => setPw(e.target.value)} aria-invalid={!!err} aria-describedby="gate-err" />
        </label>
        <button className="ch-btn" disabled={busy || !pw}>{busy ? "checking…" : "unlock"}</button>
        <p id="gate-err" className="ch-err" role="alert">{err}</p>
      </form>
    </main>
  );
}
