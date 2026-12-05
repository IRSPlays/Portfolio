"use client";
import { useRef, useState } from "react";
import { LINKS } from "@/lib/data";
import { blip } from "@/lib/bus";
import { useFestive, type Season } from "@/lib/festive";
import CypherMark from "../CypherMark";
import { FoxHat, GiftArt, Ribbon } from "../festive/Decor";
import { GitHubGlyph, InstagramGlyph, MailGlyph, PawGlyph, TikTokGlyph, VRChatGlyph, YouTubeGlyph } from "./Glyphs";

export type GhStats = { count: number; langs: { name: string; n: number }[]; latest: { name: string; date: string } | null };

// Link-in-bio for /connect, made for other furries: Cypher front and centre, then a bento of sticker tiles.
const PETS = ["*ear twitch*", "hehe :3", "purr.exe running", "pet received.", "*tail wag intensifies*", "okay one more"];
const NOW = ["Cyph's robot arm", "a new sticker sheet", "Cortex V4", "VRChat hangouts", "this website, again"];
const PALETTE: [string, string][] = [["#7cf2b0", "fur"], ["#1fa8e8", "hair"], ["#f28c9b", "ears"], ["#3e4636", "jacket"]];
const LANG_C = ["var(--mint)", "var(--cyan)", "var(--spark)", "var(--pink)", "var(--lav)"];
const href = (label: string) => LINKS.find((l) => l.label === label);

const FEST: Record<Season, { greet: string; now: string; hat: [string, string]; gift: { k: string; closed: [string, string]; open: [string, string] } }> = {
  christmas: {
    greet: "merry cypher-mas! :3 all our places, below.",
    now: "wrapping Cortex V4",
    hat: ["#e8434f", "hat · dec only"],
    gift: { k: "a present", closed: ["Tap to unwrap", "Cypher wrapped something. It's slightly chewed."], open: ["You got: one (1) fox hug.", "Non-refundable. Merry Christmas from Haziq and Cypher."] },
  },
  raya: {
    greet: "selamat hari raya! all our places, below :3",
    now: "balik kampung",
    hat: ["#17191f", "songkok · raya only"],
    gift: { k: "duit raya · one per visitor", closed: ["Tap for duit raya", "Cypher saved one green packet for you."], open: ["You got: $2 of good vibes.", "Maaf zahir & batin from Haziq and Cypher."] },
  },
};

export default function ConnectCard({ gh }: { gh: GhStats }) {
  const email = href("Email");
  const [say, setSay] = useState("hi! i'm Cypher. these are all our places.");
  const [wig, setWig] = useState(0);
  const [copied, setCopied] = useState(false);
  const [gift, setGift] = useState(false);
  const { active } = useFestive();
  const fest = active ? FEST[active] : null;
  const bubble = fest && !wig ? fest.greet : say; // the season says hello until the first pet
  const nowItems = fest ? [fest.now, ...NOW] : NOW;
  const n = useRef(0);

  const openGift = () => { if (!gift) { setGift(true); blip("whoop"); } };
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
        <span className="cn__bubble hand" key={bubble}>{bubble}</span>
        <button className="cn__fox" onClick={pet} aria-label="Pet Cypher">
          <span key={wig} className={`cn__foxbody ${wig ? "is-wiggle" : ""}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/art/chibi-boot.webp" alt="Cypher, a mint-green fox in a tech-wear jacket" width={240} height={240} />
            {active && <FoxHat season={active} />}
          </span>
        </button>
        {active && <Ribbon season={active} />}
      </div>

      <h1 className="cn__name" style={d()}><CypherMark /></h1>
      <p className="cn__sub serif" style={d()}>a very green fox. Haziq&apos;s fursona.</p>
      <ul className="cn__swatch" style={d()} aria-label="Cypher's colours">
        {PALETTE.map(([c, nme]) => <li key={nme}><i style={{ background: c }} /><span className="mono">{nme}</span></li>)}
        {fest && <li className="cn__swatch-fest"><i style={{ background: fest.hat[0] }} /><span className="mono">{fest.hat[1]}</span></li>}
      </ul>

      {/* what's on the bench right now */}
      <div className="cn__now mono" style={d()} aria-label={`Now building: ${NOW.join(", ")}`}>
        <span className="cn__now-k"><i /> currently</span>
        <span className="cn__now-track" aria-hidden>
          <span>{[...nowItems, ...nowItems].map((t, k) => <b key={k}>{t}<em>✦</em></b>)}</span>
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
          <strong className="tl__h display tl__meet">Meet <CypherMark /></strong>
          <span className="tl__note">colours, moods, likes &amp; dislikes</span>
        </a>
        <Tile label="Instagram" cls="tl--ig" glyph={<InstagramGlyph />} note="art, builds, fox content" />
        <Tile label="TikTok" cls="tl--tt" glyph={<TikTokGlyph />} note="short clips, mostly chaos" />
        <Tile label="YouTube" cls="tl--yt" glyph={<YouTubeGlyph />} note="demos & long-form" />

        {/* festive: a one-time present (December) or green packet (Raya) */}
        {fest && active && (
          <button className={`tl tl--gift tl--gift-${active} ${gift ? "is-open" : ""}`} onClick={openGift} style={d()} aria-live="polite">
            <span className="tl--gift__art"><GiftArt season={active} /></span>
            <span className="tl--gift__copy">
              <span className="tl__k mono">{fest.gift.k}</span>
              <strong className="display">{(gift ? fest.gift.open : fest.gift.closed)[0]}</strong>
              <span>{(gift ? fest.gift.open : fest.gift.closed)[1]}</span>
            </span>
          </button>
        )}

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
