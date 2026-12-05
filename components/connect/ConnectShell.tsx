"use client";
import { useFestive } from "@/lib/festive";
import Weather from "../festive/Weather";
import FestiveSwitch from "../festive/FestiveSwitch";
import { Crescent, Garland, Ground } from "../festive/Decor";

// /connect's page frame: sky, the festive layers behind the card, and the sign-off with the festive switch.
// Every festive layer sits at z-index -1 inside .cn (an isolated stack), so it paints over the sky but under all content.
export default function ConnectShell({ children }: { children: React.ReactNode }) {
  const { season, active } = useFestive();
  return (
    <main className="cn" data-season={active ?? undefined}>
      <div className="cn__sky" aria-hidden />
      {season && (
        <div className={`cn__fest ${active ? "is-on" : ""}`} aria-hidden>
          <Weather kind={season === "christmas" ? "snow" : "embers"} on={!!active} className="cn__weather" density={0.8} />
          {season === "raya" && <Crescent className="cn__moon" />}
        </div>
      )}
      {active && <Garland season={active} />}
      {children}
      <footer className="cn__foot mono">
        {active && <Ground season={active} />}
        <FestiveSwitch />
        <a href="/">haziq · cypherr</a>
        <span>failing with honour since 2022</span>
      </footer>
    </main>
  );
}
