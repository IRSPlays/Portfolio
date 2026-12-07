"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import SkyShader from "@/components/SkyShader";
import CypherMark from "@/components/CypherMark";
import { api } from "@/lib/chat/api";
import type { Message, Profile } from "@/lib/chat/types";
import Gate from "./Gate";
import ProfilePick from "./ProfilePick";
import Thread from "./Thread";
import Composer from "./Composer";
import ImageViewer from "./ImageViewer";
import { Avatar } from "./bits";
import { useChat } from "./useChat";

type Stage = "checking" | "offline" | "locked" | "pick" | "chat";
const KEY = "chat.profile";

export default function ChatApp() {
  const [stage, setStage] = useState<Stage>("checking");
  const [me, setMe] = useState<Profile | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);

  const enter = useCallback(async () => {
    const list = await api.profiles();
    setProfiles(list);
    const saved = list.find((p) => p.id === localStorage.getItem(KEY));
    if (saved) { setMe(saved); setStage("chat"); } else setStage("pick");
  }, []);

  const check = useCallback(async () => {
    setStage("checking");
    try { if (await api.me()) await enter(); else setStage("locked"); } catch { setStage("offline"); }
  }, [enter]);
  useEffect(() => { void check(); }, [check]);

  const pick = (p: Profile) => {
    localStorage.setItem(KEY, p.id); setMe(p);
    setProfiles((l) => (l.some((x) => x.id === p.id) ? l : [...l, p]));
    setStage("chat");
    void api.profiles().then(setProfiles).catch(() => {});
  };

  return (
    <div className="ch-root">
      <SkyShader className="ch-sky" />
      {stage === "checking" && <main className="ch-center"><span className="ch-spinner" aria-label="Loading" /></main>}
      {stage === "offline" && (
        <main className="ch-center">
          <section className="ch-card ch-offline">
            <img src="/wallpaper/assets/head-puzzled.webp" alt="" width={110} height={110} />
            <h1 className="ch-h">the chat server is napping</h1>
            <p>can&apos;t reach it right now. try again in a bit.</p>
            <button className="ch-btn" onClick={check}>try again</button>
          </section>
        </main>
      )}
      {stage === "locked" && <Gate onUnlock={enter} />}
      {stage === "pick" && <ProfilePick onPick={pick} />}
      {stage === "chat" && me && (
        <Chat me={me} profiles={profiles} refreshProfiles={() => api.profiles().then(setProfiles).catch(() => {})}
          onSwitch={() => { localStorage.removeItem(KEY); setStage("pick"); }}
          onLock={async () => { await api.logout().catch(() => {}); localStorage.removeItem(KEY); setStage("locked"); }} />
      )}
    </div>
  );
}

function Chat({ me, profiles, refreshProfiles, onSwitch, onLock }: {
  me: Profile; profiles: Profile[]; refreshProfiles: () => void; onSwitch: () => void; onLock: () => void;
}) {
  const chat = useChat(me);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [dragging, setDragging] = useState(false);
  const byId = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles]);

  // Someone new made a profile: fetch the list so their name shows.
  const unknown = chat.messages.some((m) => !byId.has(m.profileId)) || chat.online.some((id) => !byId.has(id));
  useEffect(() => { if (unknown) refreshProfiles(); }, [unknown, refreshProfiles]);

  const others = profiles.filter((p) => p.id !== me.id);
  const onlineOthers = others.filter((p) => chat.online.includes(p.id));
  const status = chat.status === "reconnecting" ? "reconnecting…"
    : chat.typing.length ? `${chat.typing.map((id) => byId.get(id)?.name).join(", ")} typing…`
    : onlineOthers.length ? `${onlineOthers.map((p) => p.name).join(", ")} online` : "just you here right now";

  return (
    <div className="ch-app"
      onDragOver={(e) => { if ([...e.dataTransfer.items].some((i) => i.kind === "file")) { e.preventDefault(); setDragging(true); } }}
      onDragLeave={(e) => { if (e.currentTarget === e.target || !e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false); }}
      onDrop={(e) => {
        e.preventDefault(); setDragging(false);
        const imgs = [...e.dataTransfer.files].filter((f) => f.type.startsWith("image/"));
        imgs.forEach((f) => void chat.sendImage(f, replyTo?.id ?? null));
        if (imgs.length) setReplyTo(null);
      }}>
      <header className="ch-head">
        <CypherMark className="ch-head-mark" decorative />
        <div className="ch-head-title">
          <b>cypher chat</b>
          <span className={`ch-status ${chat.status === "reconnecting" ? "warn" : onlineOthers.length || chat.typing.length ? "on" : ""}`}>{status}</span>
        </div>
        <div className="ch-head-people">{others.slice(0, 4).map((p) => <Avatar key={p.id} p={p} size={28} dot={chat.online.includes(p.id)} />)}</div>
        <button className="ch-me" onClick={() => setMenu((m) => !m)} aria-haspopup="menu" aria-expanded={menu}><Avatar p={me} size={34} /></button>
        {menu && (
          <div className="ch-me-menu" role="menu">
            <p>chatting as <b>{me.name}</b></p>
            <button role="menuitem" onClick={onSwitch}>switch profile</button>
            <button role="menuitem" onClick={onLock}>lock chat on this device</button>
          </div>
        )}
      </header>
      <Thread messages={chat.messages} pending={chat.pending} profiles={byId} me={me} reads={chat.reads} typing={chat.typing}
        hasMore={chat.hasMore} loadingOlder={chat.loadingOlder} ready={chat.status !== "loading"} onLoadOlder={chat.loadOlder} onSeen={chat.markRead}
        onReply={setReplyTo} onReact={chat.react} onDelete={chat.remove} onOpenImage={setViewing} />
      <Composer replyTo={replyTo} replyAuthor={replyTo ? byId.get(replyTo.profileId) : undefined} onCancelReply={() => setReplyTo(null)}
        onTyping={chat.setTypingOn}
        onText={(t) => { chat.sendText(t, replyTo?.id ?? null); setReplyTo(null); }}
        onImages={(files) => { files.forEach((f) => void chat.sendImage(f, replyTo?.id ?? null)); setReplyTo(null); }}
        onVoice={(b, d, pk) => { chat.sendVoice(b, d, pk, replyTo?.id ?? null); setReplyTo(null); }} />
      {dragging && <div className="ch-drop" aria-hidden><span>drop to send 📷</span></div>}
      {viewing && <ImageViewer src={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}
