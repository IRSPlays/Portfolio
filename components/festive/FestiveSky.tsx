"use client";
import { useFestive } from "@/lib/festive";
import Weather from "./Weather";
import { Crescent } from "./Decor";

// Main site: the festive layer that lives inside a sky scene (hero, sign-off).
// It sits just above the sky shader and below everything else, so it never covers type, wires or the fox.
export default function FestiveSky({ moon = false }: { moon?: boolean }) {
  const { season, active } = useFestive();
  if (!season) return null;
  return (
    <div className={`fsky ${active ? "is-on" : ""}`} aria-hidden>
      <Weather kind={season === "christmas" ? "snow" : "embers"} on={!!active} />
      {moon && season === "raya" && <Crescent className="fsky__moon" />}
    </div>
  );
}
