"use client";
import { useRef, useState } from "react";
import { LINKS } from "@/lib/data";
import { blip } from "@/lib/bus";
import { GitHubGlyph, InstagramGlyph, MailGlyph, PawGlyph, TikTokGlyph, VRChatGlyph, YouTubeGlyph } from "./Glyphs";

export type GhStats = { count: number; langs: { name: string; n: number }[]; latest: { name: string; date: string } | null };

// Link-in-bio for /connect, made for other furries: Cypher front and centre, then a bento of sticker tiles.
const PETS = ["*ear twitch*", "hehe :3", "purr.exe running", "pet received.", "*tail wag intensifies*", "okay one more"];
const NOW = ["Cyph's robot arm", "a new sticker sheet", "Cortex V4", "VRChat hangouts", "this website, again"];
const PALETTE: [string, string][] = [["#7cf2b0", "fur"], ["#1fa8e8", "hair"], ["#f28c9b", "ears"], ["#3e4636", "jacket"]];
const LANG_C = ["var(--mint)", "var(--cyan)", "var(--spark)", "var(--pink)", "var(--lav)"];
const href = (label: string) => LINKS.find((l) => l.label === label);

export default function ConnectCard({ gh }: { gh: GhStats }) {
  const email = href("Email");
  const [say, setSay] = useState("hi! i'm Cypher. these are all our places.");
  const [wig, setWig] = useState(0);
  const [copied, setCopied] = useState(false);
  const n = useRef(0);

  const pet = () => { setSay(PETS[n.current++ % PETS.length]); setWig((w) => w + 1); blip("boop"); };
  const copy = async () => {
    if (!email) return;
    try { await navigator.clipboard.writeText(email.handle); setCopied(true); blip("chirp"); setTimeout(() => setCopied(false), 2000); } catch { /* ignore */ }
  };

  let i = 0;
  const d = () => ({ ["--i" as string]: i++ });
  const total = gh.langs.reduce((a, l) => a + l.n, 0) || 1;

  const Tile = ({ label, cls, glyph, note, big }: { label: string; cls: string; glyph: React.ReactNode; note: string; big?: boolean }) => {
    const l = href(label);
    if (!l) return null;
    return (
      <a className={`tl ${cls}`} href={l.href} target="_blank" rel="noreferrer" style={d()} onMouseEnter={() => blip("tick")}>
        <span className="tl__top">
          <span className="tl__glyph">{glyph}</span>
          <span className="tl__arrow">↗</span>
        </span>
        <span className="tl__k mono">{label}</span>
        <strong className={`tl__h display ${big ? "tl__h--big" : ""}`}>{l.handle}</strong>
        <span className="tl__note">{note}</span>
      </a>
    );
  };

  return (
    <section className="cn__card">
      <div className="cn__hello" style={d()}>
        <span className="cn__bubble hand" key={say}>{say}</span>
        <button className="cn__fox" onClick={pet} aria-label="Pet Cypher">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={wig} className={wig ? "is-wiggle" : ""} src="/art/chibi-boot.webp" alt="Cypher, a mint-green fox in a tech-wear jacket" width={240} height={240} />
        </button>
      </div>

      <h1 className="cn__name display" style={d()}>Cypher</h1>
      <p className="cn__sub serif" style={d()}>a very green fox. Haziq&apos;s fursona.</p>
      <ul className="cn__swatch" style={d()} aria-label="Cypher's colours">
        {PALETTE.map(([c, nme]) => <li key={nme}><i style={{ background: c }} /><span className="mono">{nme}</span></li>)}
      </ul>

      {/* what's on the bench right now */}
      <div className="cn__now mono" style={d()} aria-label={`Now building: ${NOW.join(", ")}`}>
        <span className="cn__now-k"><i /> currently</span>
        <span className="cn__now-track" aria-hidden>
          <span>{[...NOW, ...NOW].map((t, k) => <b key={k}>{t}<em>✦</em></b>)}</span>
        </span>
      </div>

      <a className="cn__primary" href="/" style={d()}>
        <span className="mono">the main site · eleven chapters, one fox</span>
        <strong className="display">Come see our world</strong>
        <span className="cn__arrow">→</span>
      </a>

      <div className="bento">
        {/* VRChat: the featured one */}
        {href("VRChat") && (
          <a className="tl tl--vr" href={href("VRChat")!.href} target="_blank" rel="noreferrer" style={d()} onMouseEnter={() => blip("tick")}>
            <span className="tl__top">
              <span className="tl__glyph"><VRChatGlyph /></span>
              <span className="tl__k mono">vrchat</span>
              <span className="tl__arrow">↗</span>
            </span>
            <strong className="tl__h tl__h--big display">{href("VRChat")!.handle}</strong>
            <span className="tl__note">come say hi in-world. friend requests welcome, boops encouraged.</span>
          </a>
        )}

        <a className="tl tl--ref" href="/#fox" style={d()} onMouseEnter={() => blip("tick")}>
          <span className="tl__top">
            <span className="tl__glyph"><PawGlyph /></span>
            <span className="tl__arrow">→</span>
          </span>
          <span className="tl__k mono">ref sheet</span>
          <strong className="tl__h display">Meet Cypher</strong>
          <span className="tl__note">colours, moods, likes &amp; dislikes</span>
        </a>
        <Tile label="Instagram" cls="tl--ig" glyph={<InstagramGlyph />} note="art, builds, fox content" />
        <Tile label="TikTok" cls="tl--tt" glyph={<TikTokGlyph />} note="short clips, mostly chaos" />
        <Tile label="YouTube" cls="tl--yt" glyph={<YouTubeGlyph />} note="demos & long-form" />

        {/* GitHub: wide, dark, live stats */}
        {href("GitHub") && (
          <a className="tl tl--gh" href={href("GitHub")!.href} target="_blank" rel="noreferrer" style={d()} onMouseEnter={() => blip("tick")}>
            <span className="tl__top">
              <span className="tl__glyph"><GitHubGlyph /></span>
              <span className="tl__k mono">github · {href("GitHub")!.handle}</span>
              <span className="tl__arrow">↗</span>
            </span>
            <span className="gh__stats">
              <span><strong className="display">{gh.count}</strong><em className="mono">original repos</em></span>
              {gh.latest && <span><strong className="display gh__latest">{gh.latest.name}</strong><em className="mono">last push · {gh.latest.date}</em></span>}
            </span>
            <span className="gh__bar" aria-hidden>
              {gh.langs.map((l, k) => <i key={l.name} style={{ flex: l.n / total, background: LANG_C[k % LANG_C.length] }} />)}
            </span>
            <span className="gh__legend mono">
              {gh.langs.map((l, k) => <span key={l.name}><i style={{ background: LANG_C[k % LANG_C.length] }} />{l.name} {l.n}</span>)}
            </span>
          </a>
        )}

        {email && (
          <button className="tl tl--mail" onClick={copy} style={d()}>
            <span className="tl__top">
              <span className="tl__glyph"><MailGlyph /></span>
              <span className="tl__k mono">email</span>
              <span className={`tl__copy mono ${copied ? "is-done" : ""}`}>{copied ? "✓ copied" : "⧉ tap to copy"}</span>
            </span>
            <strong className="tl__h display">{email.handle}</strong>
          </button>
        )}
      </div>
    </section>
  );
}
