"use client";
import { useEffect, useMemo, useRef } from "react";
import CypherMark from "@/components/CypherMark";
import type { LetterMeta, LockState } from "@/lib/letter/client";
import { backupUrl } from "@/lib/letter/client";
import { lockState } from "@/lib/letter/server/timelock";
import { countdown, formatCountdown, formatDate, formatAgo, formatTime } from "@/lib/letter/time";
import Envelope from "./Envelope";
import { Titled, useNow } from "./bits";

// A letter's state as of `now`, so cards flip to "ready" on their own while the shelf is open.
export const liveState = (l: LetterMeta, now: number): LockState =>
  lockState({ status: l.state === "draft" ? "draft" : "sealed", revealAt: l.revealAt, openWhen: l.openWhen, breakRequestedAt: l.breakRequestedAt, openedAt: l.openedAt }, now);

const tiltOf = (id: string) => ((parseInt(id.slice(0, 4), 16) % 7) - 3) * 1.1;

type Props = {
  letters: LetterMeta[]; skew: number; fresh?: string | null;
  onPick: (l: LetterMeta, state: LockState) => void; onNew: () => void; onSignOut: () => void;
};

export default function Shelf({ letters, skew, fresh, onPick, onNew, onSignOut }: Props) {
  const now = useNow(skew);
  const grid = useRef<HTMLDivElement>(null);
  const rows = useMemo(() => letters.map((l) => ({ l, s: liveState(l, now) })), [letters, now]);

  const sealed = rows.filter((r) => r.s === "sealed" || r.s === "waiting").length;
  const ready = rows.filter((r) => r.s === "ready").length;
  const next = rows.filter((r) => r.l.revealAt && r.l.revealAt > now).sort((a, b) => a.l.revealAt! - b.l.revealAt!)[0];

  useEffect(() => {
    const g = grid.current;
    if (!g || matchMedia("(pointer: coarse)").matches) return;
    const move = (e: PointerEvent) => {
      const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
      g.querySelectorAll<HTMLElement>(".lt-float").forEach((f, i) => { const k = (i % 3 + 1) * 4; f.style.translate = `${-x * k}px ${-y * k}px`; });
    };
    addEventListener("pointermove", move, { passive: true });
    return () => removeEventListener("pointermove", move);
  }, []);

  return (
    <section className="lt-screen">
      <div className="lt-topbar"><CypherMark decorative /><button className="lt-ghost" onClick={onSignOut}>sign out</button></div>
      <header className="lt-shelf-head">
        <div className="lt-mono" style={{ color: "var(--mint)" }}>/letter</div>
        <h1>Letters <em>to me</em></h1>
        <div className="lt-shelf-sub lt-mono">
          <span><b>{letters.length}</b> {letters.length === 1 ? "letter" : "letters"}</span>
          <span><b>{sealed}</b> still sealed</span>
          {ready > 0
            ? <span className="lt-next ready"><i />{ready === 1 ? "one is ready to open" : `${ready} are ready to open`}</span>
            : next ? <span className="lt-next"><i />next one opens {formatAgoForward(next.l.revealAt!, now)}</span> : null}
        </div>
      </header>

      <div className="lt-grid" ref={grid}>
        {rows.map(({ l, s }, i) => (
          <div key={l.id} className={`lt-slot is-${s}${fresh === l.id ? " fresh" : ""}`} style={{ animationDelay: `${.1 + i * .08}s` }}>
            <button onClick={() => onPick(l, s)} aria-label={`${l.title || "Untitled"}, ${s}`}>
              <div className="lt-float" style={{ ["--tilt-h" as string]: `${-tiltOf(l.id) * .4}deg` }}>
                <Envelope state={s} label={l.title || "untitled"} tilt={tiltOf(l.id)} />
              </div>
              <div className="lt-cap">
                <div className="t"><Titled text={l.title} /></div>
                <div className="m lt-mono">{meta(l, s, now)}</div>
                <Status l={l} s={s} now={now} />
              </div>
            </button>
          </div>
        ))}
        <div className="lt-slot" style={{ animationDelay: `${.1 + rows.length * .08}s` }}>
          <button className="lt-new" onClick={onNew}>
            <div><div className="pen">{letters.length ? "write a new letter" : "write your first letter"}</div><div className="lt-mono" style={{ marginTop: 10 }}>to future me</div></div>
          </button>
        </div>
      </div>

      <footer className="lt-shelf-foot">
        <a className="lt-ghost" href={backupUrl} download>download backup</a>
      </footer>
    </section>
  );
}

function formatAgoForward(at: number, now: number) {
  const c = countdown(at, now);
  if (c.y) return `in ${c.y} year${c.y > 1 ? "s" : ""}${c.d > 30 ? `, ${Math.floor(c.d / 30.44)} months` : ""}`;
  if (c.d) return `in ${c.d} day${c.d > 1 ? "s" : ""}`;
  return c.h ? `in ${c.h} hours` : "very soon";
}

function meta(l: LetterMeta, s: LockState, now: number) {
  if (s === "draft") return `edited ${formatAgo(l.updatedAt, now)}`;
  if (s === "opened" && l.openedAt) return `opened ${formatDate(l.openedAt)}`;
  return `written ${formatDate(l.sealedAt ?? l.createdAt)}`;
}

function Status({ l, s, now }: { l: LetterMeta; s: LockState; now: number }) {
  if (s === "draft") return <div className="cd draft lt-mono">keep writing</div>;
  if (s === "ready") return <div className="cd ready lt-mono">ready to open</div>;
  if (s === "opened") return <div className="cd dim lt-mono">opened</div>;
  if (s === "waiting") return <div className="cd lt-mono">unlocks {formatTime(l.revealAt!)} · {formatCountdown(countdown(l.revealAt!, now)).replace("opens in ", "")}</div>;
  if (l.openWhen) return <div className="cd when">opens when {l.openWhen}</div>;
  return <div className="cd lt-mono">{formatCountdown(countdown(l.revealAt!, now))}</div>;
}
