"use client";
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Message, Pending, Profile } from "@/lib/chat/types";
import Bubble from "./Bubble";
import { Avatar, fmtDay } from "./bits";

type Item = { key: string; profileId: string; createdAt: number; msg?: Message; pend?: Pending };
const GAP = 5 * 60 * 1000;
const dayOf = (t: number) => new Date(t).toDateString();

type Props = {
  messages: Message[]; pending: Pending[]; profiles: Map<string, Profile>; me: Profile;
  reads: Record<string, number>; typing: string[]; hasMore: boolean; loadingOlder: boolean; ready: boolean;
  onLoadOlder: () => Promise<void>; onSeen: (upTo: number) => void;
  onReply: (m: Message) => void; onReact: (id: number, e: string) => void; onDelete: (id: number) => void; onOpenImage: (src: string) => void;
};

export default function Thread(p: Props) {
  const box = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true), anchor = useRef<{ h: number; top: number } | null>(null);
  const [menuFor, setMenuFor] = useState<number | null>(null);
  const [newBelow, setNewBelow] = useState(false);
  const byId = useMemo(() => new Map(p.messages.map((m) => [m.id, m])), [p.messages]);

  const items: Item[] = useMemo(() => [
    ...p.messages.map((m) => ({ key: `m${m.id}`, profileId: m.profileId, createdAt: m.createdAt, msg: m })),
    ...p.pending.map((x) => ({ key: `p${x.clientId}`, profileId: x.profileId, createdAt: x.createdAt, pend: x })),
  ], [p.messages, p.pending]);

  // Where each other person has read up to → show their little avatar under that message.
  const seenAt = useMemo(() => {
    const out = new Map<number, Profile[]>();
    for (const [pid, upTo] of Object.entries(p.reads)) {
      if (pid === p.me.id) continue;
      const prof = p.profiles.get(pid);
      let hit: Message | undefined;
      for (let i = p.messages.length - 1; i >= 0; i--) { const m = p.messages[i]; if (m.id <= upTo && m.profileId === p.me.id && !m.deleted) { hit = m; break; } }
      if (prof && hit) out.set(hit.id, [...(out.get(hit.id) ?? []), prof]);
    }
    return out;
  }, [p.reads, p.messages, p.profiles, p.me.id]);

  const lastKey = items.at(-1)?.key, firstId = p.messages[0]?.id;
  const lastMine = items.at(-1)?.profileId === p.me.id;
  const lastMsgId = p.messages.at(-1)?.id ?? 0;

  const toBottom = (smooth: boolean) => { const el = box.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" }); };

  // Older page arrived above: keep what you were looking at in place.
  useLayoutEffect(() => {
    const el = box.current, a = anchor.current;
    if (el && a) { el.scrollTop = el.scrollHeight - a.h + a.top; anchor.current = null; }
  }, [firstId]);

  // New message at the bottom: follow it if you were already at the bottom (or sent it), otherwise show the pill.
  const first = useRef(true);
  useLayoutEffect(() => {
    if (!lastKey) return;
    if (first.current) { first.current = false; toBottom(false); return; }
    if (atBottom.current || lastMine) { toBottom(true); setNewBelow(false); } else setNewBelow(true);
  }, [lastKey, lastMine]);
  useEffect(() => { if (atBottom.current && p.typing.length) toBottom(true); }, [p.typing.length]);
  // Anything below growing (a photo decoding, a "seen" row, reactions) keeps you pinned if you were at the bottom.
  const inner = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = inner.current; if (!el) return;
    const ro = new ResizeObserver(() => { if (atBottom.current && !anchor.current) toBottom(false); });
    ro.observe(el); return () => ro.disconnect();
  }, []);

  const onSeen = p.onSeen;
  useEffect(() => {
    const seen = () => { if (atBottom.current && lastMsgId) onSeen(lastMsgId); };
    seen();
    document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, [lastMsgId, onSeen]);

  const onScroll = () => {
    const el = box.current!;
    atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    if (atBottom.current) { setNewBelow(false); if (lastMsgId) onSeen(lastMsgId); }
    if (el.scrollTop < 300 && p.hasMore && !p.loadingOlder && p.messages.length) {
      anchor.current = { h: el.scrollHeight, top: el.scrollTop };
      void p.onLoadOlder();
    }
  };

  useEffect(() => {
    if (menuFor == null) return;
    const close = () => setMenuFor(null);
    const k = (e: KeyboardEvent) => e.key === "Escape" && close();
    const t = setTimeout(() => addEventListener("click", close), 0);
    addEventListener("keydown", k);
    return () => { clearTimeout(t); removeEventListener("click", close); removeEventListener("keydown", k); };
  }, [menuFor]);

  const jump = (id: number) => {
    const el = document.getElementById(`m-${id}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
  };

  return (
    <div className="ch-thread" ref={box} onScroll={onScroll} role="log" aria-live="polite">
      <div className="ch-thread-inner" ref={inner}>
        {p.hasMore && p.messages.length >= 50 && <div className="ch-older">{p.loadingOlder ? "loading older…" : "scroll up for more"}</div>}
        {!p.hasMore && p.messages.length > 0 && <div className="ch-older">the very beginning ✦</div>}
        {p.ready && !items.length && (
          <div className="ch-empty">
            <img src="/wallpaper/assets/head-happy.webp" alt="" width={120} height={120} />
            <p>no messages yet — say hi 👋</p>
          </div>
        )}
        {items.map((it, i) => {
          const prev = items[i - 1], next = items[i + 1];
          const newDay = !prev || dayOf(prev.createdAt) !== dayOf(it.createdAt);
          const first = newDay || prev.profileId !== it.profileId || it.createdAt - prev.createdAt > GAP;
          const last = !next || next.profileId !== it.profileId || next.createdAt - it.createdAt > GAP || dayOf(next.createdAt) !== dayOf(it.createdAt);
          const replyTo = it.msg?.replyTo ?? it.pend?.replyTo;
          const id = it.msg?.id;
          return (
            <Fragment key={it.key}>
              {newDay && <div className="ch-day"><span>{fmtDay(it.createdAt)}</span></div>}
              <Bubble msg={it.msg} pend={it.pend} author={p.profiles.get(it.profileId)} me={p.me} profiles={p.profiles}
                first={first} last={last} reply={replyTo ? byId.get(replyTo) ?? null : null} seenBy={id ? seenAt.get(id) ?? [] : []}
                menu={menuFor === id && id != null} setMenu={(o) => setMenuFor(o && id != null ? id : null)}
                onReply={() => it.msg && p.onReply(it.msg)} onReact={(e) => id && p.onReact(id, e)} onDelete={() => id && p.onDelete(id)}
                onOpenImage={p.onOpenImage} onJump={jump} />
            </Fragment>
          );
        })}
        {p.typing.map((pid) => (
          <div key={pid} className="ch-msg theirs first last ch-typing-row">
            <div className="ch-msg-av"><Avatar p={p.profiles.get(pid)} size={30} /></div>
            <div className="ch-bubble ch-typing" aria-label={`${p.profiles.get(pid)?.name} is typing`}><i /><i /><i /></div>
          </div>
        ))}
      </div>
      {newBelow && <button className="ch-newpill" onClick={() => toBottom(true)}>new messages ↓</button>}
    </div>
  );
}
