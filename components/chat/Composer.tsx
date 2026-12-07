"use client";
import { useEffect, useRef, useState } from "react";
import type { Message, Profile } from "@/lib/chat/types";
import { snippet } from "./bits";

type Props = {
  replyTo: Message | null; replyAuthor?: Profile; onCancelReply: () => void;
  onText: (text: string) => void; onTyping: (on: boolean) => void;
  extras?: React.ReactNode; // attach + mic buttons (Task 8)
  hidden?: boolean;         // composer swaps out while recording
};

export default function Composer({ replyTo, replyAuthor, onCancelReply, onText, onTyping, extras, hidden }: Props) {
  const [text, setText] = useState("");
  const ta = useRef<HTMLTextAreaElement>(null);
  const coarse = useRef(false);
  useEffect(() => { coarse.current = matchMedia("(pointer: coarse)").matches; }, []);
  useEffect(() => { if (replyTo) ta.current?.focus(); }, [replyTo]);

  const fit = () => { const el = ta.current!; el.style.height = "0px"; el.style.height = `${Math.min(el.scrollHeight, 160)}px`; };
  const send = () => {
    const t = text.trim();
    if (!t) return;
    onText(t); setText(""); onTyping(false);
    requestAnimationFrame(fit);
  };

  return (
    <div className="ch-composer">
      {replyTo && (
        <div className="ch-replying">
          <div className="ch-quote" style={{ borderColor: replyAuthor?.color }}><b>Replying to {replyAuthor?.name}</b><span>{snippet(replyTo)}</span></div>
          <button onClick={onCancelReply} aria-label="Cancel reply">✕</button>
        </div>
      )}
      <div className="ch-compose-row" hidden={hidden}>
        {extras}
        <textarea ref={ta} rows={1} value={text} placeholder="message…" maxLength={4000} aria-label="Message"
          onChange={(e) => { setText(e.target.value); fit(); onTyping(!!e.target.value.trim()); }}
          onBlur={() => onTyping(false)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !coarse.current && !e.nativeEvent.isComposing) { e.preventDefault(); send(); }
            if (e.key === "Escape" && replyTo) onCancelReply();
          }} />
        <button className="ch-send" onClick={send} disabled={!text.trim()} aria-label="Send">
          <svg viewBox="0 0 24 24"><path d="M3.4 20.4 21 12 3.4 3.6l-.1 6.5L15 12 3.3 13.9z" /></svg>
        </button>
      </div>
    </div>
  );
}
