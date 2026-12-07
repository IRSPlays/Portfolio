"use client";
import { useRef } from "react";
import { mediaUrl } from "@/lib/chat/api";
import type { Message, Pending, Profile } from "@/lib/chat/types";
import { Avatar, Linkify, fmtTime, snippet } from "./bits";
import VoicePlayer from "./VoicePlayer";

export const REACTIONS = ["❤️", "😂", "😮", "😢", "👍", "🔥"];

type Props = {
  msg?: Message; pend?: Pending; author?: Profile; me: Profile; profiles: Map<string, Profile>;
  first: boolean; last: boolean; reply?: Message | null; seenBy: Profile[];
  menu: boolean; setMenu: (open: boolean) => void;
  onReply: () => void; onReact: (emoji: string) => void; onDelete: () => void; onOpenImage: (src: string) => void; onJump: (id: number) => void;
};

export default function Bubble({ msg, pend, author, me, profiles, first, last, reply, seenBy, menu, setMenu, onReply, onReact, onDelete, onOpenImage, onJump }: Props) {
  const mine = (msg?.profileId ?? pend?.profileId) === me.id;
  const kind = msg?.kind ?? pend!.kind;
  const press = useRef<ReturnType<typeof setTimeout>>(undefined);
  const deleted = msg?.deleted;
  const w = msg?.width ?? pend?.width, h = msg?.height ?? pend?.height;
  const imgSrc = msg?.mediaId ? mediaUrl(msg.mediaId) : pend?.previewUrl;

  const startPress = (e: React.PointerEvent) => {
    if (!msg || deleted || e.pointerType === "mouse") return;
    press.current = setTimeout(() => { navigator.vibrate?.(15); setMenu(true); }, 430);
  };
  const endPress = () => clearTimeout(press.current);

  const reactions = Object.entries(msg?.reactions ?? {});
  const body = deleted ? <p className="ch-deleted">message deleted</p>
    : kind === "text" ? <p className="ch-text"><Linkify text={msg?.text ?? pend?.text ?? ""} /></p>
    : kind === "image" ? (
      <button className="ch-img" style={{ aspectRatio: w && h ? `${w} / ${h}` : "4 / 3" }} onClick={() => imgSrc && onOpenImage(imgSrc)} aria-label="Open photo">
        {imgSrc && <img src={imgSrc} alt="" loading="lazy" draggable={false} />}
      </button>)
    : <VoicePlayer src={(msg?.mediaId ? mediaUrl(msg.mediaId) : pend?.previewUrl) ?? ""} duration={msg?.duration ?? pend?.duration ?? 1} peaks={msg?.peaks ?? pend?.peaks ?? []} />;

  return (
    <div id={msg ? `m-${msg.id}` : undefined} className={`ch-msg ${mine ? "mine" : "theirs"} ${first ? "first" : ""} ${last ? "last" : ""}`}>
      {!mine && <div className="ch-msg-av">{last && <Avatar p={author} size={30} />}</div>}
      <div className="ch-msg-col">
        {!mine && first && <span className="ch-name" style={{ color: author?.color }}>{author?.name}</span>}
        <div className={`ch-bubble k-${kind} ${pend ? "is-pending" : ""} ${pend?.failed ? "is-failed" : ""} ${deleted ? "is-deleted" : ""}`}
          onPointerDown={startPress} onPointerUp={endPress} onPointerLeave={endPress} onPointerCancel={endPress}
          onContextMenu={(e) => { if (msg && !deleted) { e.preventDefault(); setMenu(true); } }}>
          {msg?.replyTo && !deleted && (
            <button className="ch-quote" onClick={() => onJump(msg.replyTo!)} style={{ borderColor: profiles.get(reply?.profileId ?? "")?.color }}>
              <b>{profiles.get(reply?.profileId ?? "")?.name ?? "message"}</b><span>{snippet(reply)}</span>
            </button>
          )}
          {pend?.replyTo && <div className="ch-quote" style={{ borderColor: profiles.get(reply?.profileId ?? "")?.color }}><b>{profiles.get(reply?.profileId ?? "")?.name}</b><span>{snippet(reply)}</span></div>}
          {body}
          {pend && !pend.failed && kind !== "text" && pend.progress < 1 && <span className="ch-progress" style={{ ["--p" as string]: pend.progress }} aria-label="Uploading" />}
          {msg && !deleted && (
            <div className="ch-hover" aria-hidden={!menu}>
              <button onClick={onReply} aria-label="Reply" title="Reply">↩</button>
              <button onClick={() => setMenu(!menu)} aria-label="React" title="React">☺</button>
            </div>
          )}
        </div>
        {pend?.failed && <button className="ch-failed" onClick={pend.retry}>⚠ {pend.error || "couldn't send"} · retry</button>}
        {!!reactions.length && (
          <div className="ch-reacts">
            {reactions.map(([e, who]) => (
              <button key={e} className={who.includes(me.id) ? "on" : ""} onClick={() => onReact(e)} title={who.map((id) => profiles.get(id)?.name).join(", ")}>
                {e}{who.length > 1 && <small>{who.length}</small>}
              </button>
            ))}
          </div>
        )}
        {last && <span className="ch-time">{fmtTime(msg?.createdAt ?? pend!.createdAt)}{pend && !pend.failed && " · sending"}</span>}
        {!!seenBy.length && <span className="ch-seen">{seenBy.map((p) => <Avatar key={p.id} p={p} size={16} />)}<em>seen</em></span>}
        {menu && msg && (
          <div className="ch-menu" role="menu" onClick={(e) => e.stopPropagation()}>
            <div className="ch-menu-emoji">
              {REACTIONS.map((e) => <button key={e} role="menuitem" onClick={() => { onReact(e); setMenu(false); }}>{e}</button>)}
            </div>
            <div className="ch-menu-acts">
              <button role="menuitem" onClick={() => { onReply(); setMenu(false); }}>Reply</button>
              {msg.kind === "text" && <button role="menuitem" onClick={() => { void navigator.clipboard?.writeText(msg.text ?? ""); setMenu(false); }}>Copy</button>}
              {mine && <button role="menuitem" className="danger" onClick={() => { onDelete(); setMenu(false); }}>Delete</button>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
