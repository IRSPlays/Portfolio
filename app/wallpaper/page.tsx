import type { Metadata } from "next";
import "./wallpaper.css";

export const metadata: Metadata = {
  title: { absolute: "Cypher · Wallpapers" },
  description: "Animated Cypher wallpapers for Wallpaper Engine: live clock, night sky, stickers and a music-reactive mode. Work in progress.",
  alternates: { canonical: "/wallpaper" },
  openGraph: { url: "/wallpaper", title: "Cypher · Wallpapers", description: "Animated Cypher wallpapers for Wallpaper Engine.", images: [{ url: "/og-connect.jpg", width: 1200, height: 630, alt: "Cypher the fox" }] },
  twitter: { card: "summary_large_image", images: ["/og-connect.jpg"] },
};

const CONCEPTS = [
  { id: "5-shift-stickers", name: "Night Shift × Stickers", tags: ["clock", "stickers", "click Cypher"], pick: true,
    blurb: "The Night Shift world with the sticker layer on top. Pixel Cypher chats from a sticker and says something different through the day." },
  { id: "1-night-shift", name: "Night Shift", tags: ["clock", "sky follows the time"],
    blurb: "A big live clock and a status sticker that changes with the hour. The sky goes from 3am ink to pink dusk, and a mint grid floor rolls toward you." },
  { id: "2-sticker-wall", name: "Sticker Wall", tags: ["stickers", "hover", "click faces"],
    blurb: "Cypher as a die-cut sticker with his moods floating around him. Hover to lift a sticker, click a face to peel it and slap on a new one." },
  { id: "3-neon-rooftop", name: "Neon Rooftop", tags: ["cinematic", "city"],
    blurb: "A rooftop at dusk over a flickering city. Signal pulses run along the power lines and a neon CYPHER sign buzzes on the tower." },
  { id: "4-signal", name: "Signal", tags: ["music-reactive"],
    blurb: "Reacts to whatever is playing: a spectrum ring, bass that kicks the logo and sky, and a mood bubble from “zzz” to “TURN IT UP!!”." },
];

// A gallery of the wallpaper concepts. Each one is a standalone page in public/wallpaper/mockups, ready for Wallpaper Engine.
export default function WallpaperPage() {
  return (
    <main className="wp">
      <header className="wp__head">
        <p className="wp__eyebrow mono"><i /> hazcreates.dev / wallpaper</p>
        <h1 className="wp__title">Cypher, on your desktop.</h1>
        <p className="wp__lede">Animated wallpapers for Wallpaper Engine, in the same night sky as this site. These are the concepts: open one, move your mouse around, click things.</p>
      </header>

      <ul className="wp__grid">
        {CONCEPTS.map((c, i) => (
          <li key={c.id} className={`wp__card ${c.pick ? "is-pick" : ""}`} style={{ rotate: `${[-.6, .5, -.4, .6, -.5][i]}deg` }}>
            <a href={`/wallpaper/mockups/${c.id}.html`} className="wp__shot" target="_blank" rel="noopener">
              <img src={`/wallpaper/previews/${c.id}.webp`} alt={`${c.name} wallpaper preview`} width={1280} height={720} loading={i < 2 ? "eager" : "lazy"} />
              <span className="wp__open mono">open live ↗</span>
            </a>
            <div className="wp__meta">
              <span className="wp__num mono">{String(c.id.split("-")[0]).padStart(2, "0")}{c.pick && <b> · the pick</b>}</span>
              <h2>{c.name}</h2>
              <p>{c.blurb}</p>
              <ul className="wp__tags mono">{c.tags.map((t) => <li key={t}>{t}</li>)}</ul>
            </div>
          </li>
        ))}
      </ul>

      <section className="wp__how">
        <h2>Use one in Wallpaper Engine</h2>
        <ol>
          <li>Download or clone the site&apos;s repo and find <code>public/wallpaper/</code>.</li>
          <li>In Wallpaper Engine: <b>Open Wallpaper → Create a Wallpaper → Open file</b>, then pick a page in <code>mockups/</code>.</li>
          <li>Turn on mouse input for the hover and click bits. <i>Signal</i> listens to your system audio by itself.</li>
        </ol>
        <p className="wp__note hand">a proper one-click download is coming once one of these wins :3</p>
      </section>

      <footer className="wp__foot mono"><a href="/">haziq · cypherr</a><a href="/connect">find cypher</a></footer>
    </main>
  );
}
