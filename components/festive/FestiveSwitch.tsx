"use client";
import { setFestiveEnabled, useFestive } from "@/lib/festive";
import { blip, setMood } from "@/lib/bus";

// The off switch at the bottom of every page. Hidden in months with no season: nothing to turn off.
export default function FestiveSwitch({ className = "" }: { className?: string }) {
  const { season, enabled } = useFestive();
  if (!season) return null;
  const name = season === "christmas" ? "christmas" : "hari raya";
  const flip = () => {
    const next = !enabled;
    setFestiveEnabled(next);
    blip(next ? "chirp" : "tick");
    setMood(next
      ? { mood: "excited", say: season === "christmas" ? "Snow's back on!" : "Lanterns back on!", ttl: 2400, priority: 4 }
      : { mood: "thankful", say: "Packed the decorations away. See you next season.", ttl: 2800, priority: 4 });
  };
  return (
    <button
      type="button"
      className={`fswitch fswitch--${season} ${enabled ? "is-on" : ""} mono ${className}`}
      onClick={flip}
      role="switch"
      aria-checked={enabled}
      aria-label={`${name} mode`}
    >
      <span>{enabled ? `${name} mode · on` : "festive modes · off"}</span>
      <span className="fswitch__track" aria-hidden><i /></span>
    </button>
  );
}
