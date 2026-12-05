"use client";
import { useEffect, useState } from "react";

// Festive modes: the site dresses up by the calendar (Singapore time, whole months).
//   December        → christmas
//   February, March → raya
// A visitor can switch every season off from the footer; the choice is remembered on that device.
// Preview any season with ?season=christmas | raya | none.

export type Season = "christmas" | "raya";

const KEY = "cypher:festive";
const EVENT = "cypher:festive";

export function seasonFor(date: Date): Season | null {
  const month = Number(new Intl.DateTimeFormat("en-SG", { timeZone: "Asia/Singapore", month: "numeric" }).format(date));
  if (month === 12) return "christmas";
  if (month === 2 || month === 3) return "raya";
  return null;
}

function currentSeason(): Season | null {
  const q = new URLSearchParams(location.search).get("season");
  if (q === "christmas" || q === "raya") return q;
  if (q === "none") return null;
  return seasonFor(new Date());
}

function readEnabled() {
  try { return localStorage.getItem(KEY) !== "off"; } catch { return true; }
}

export function setFestiveEnabled(on: boolean) {
  try { if (on) localStorage.removeItem(KEY); else localStorage.setItem(KEY, "off"); } catch { /* private mode: still applies for this visit */ }
  window.dispatchEvent(new CustomEvent<boolean>(EVENT, { detail: on }));
}

export type Festive = {
  /** the calendar's season, whether or not the visitor switched it off */
  season: Season | null;
  /** the visitor's switch */
  enabled: boolean;
  /** what to actually show: the season, if it is on */
  active: Season | null;
};

// Season is decided on the client only: pages are cached for a day, so the server's date can't be trusted,
// and rendering nothing festive on the server keeps hydration clean.
export function useFestive(): Festive {
  const [season, setSeason] = useState<Season | null>(null);
  const [enabled, setEnabled] = useState(true);
  useEffect(() => {
    setSeason(currentSeason());
    setEnabled(readEnabled());
    const on = (e: Event) => setEnabled((e as CustomEvent<boolean>).detail);
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return { season, enabled, active: enabled ? season : null };
}
