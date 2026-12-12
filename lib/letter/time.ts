// Dates for the letter UI. Pure functions: tested under node, used in the browser.

// The zone's offset from UTC (ms) at a given instant.
function offset(at: number, tz: string): number {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(at).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(at / 1000) * 1000;
}

// UTC instant of 00:00 on a calendar date in a zone. Guess, measure the offset there, correct twice (handles DST edges).
export function revealInstant(dateISO: string, tz: string): number {
  const [y, m, d] = dateISO.split("-").map(Number);
  const wall = Date.UTC(y, m - 1, d);
  let t = wall - offset(wall, tz);
  t = wall - offset(t, tz);
  return wall - offset(t, tz);
}

function ymd(at: number, tz: string) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(at).map((x) => [x.type, x.value]));
  return { y: +p.year, m: +p.month, d: +p.day };
}
const pad = (n: number) => String(n).padStart(2, "0");

export function addYears(nowMs: number, years: number, tz: string): string {
  const { y, m, d } = ymd(nowMs, tz);
  const last = new Date(Date.UTC(y + years, m, 0)).getUTCDate(); // 29 Feb → 28 Feb
  return `${y + years}-${pad(m)}-${pad(Math.min(d, last))}`;
}

export type Countdown = { y: number; d: number; h: number; m: number; s: number };
export function countdown(target: number, now: number): Countdown {
  if (target <= now) return { y: 0, d: 0, h: 0, m: 0, s: 0 };
  const from = new Date(now);
  const plus = (k: number) => { const x = new Date(from); x.setUTCFullYear(from.getUTCFullYear() + k); return x.getTime(); };
  let y = 0;
  while (plus(y + 1) <= target) y++;
  let rest = Math.floor((target - plus(y)) / 1000);
  const d = Math.floor(rest / 86400); rest -= d * 86400;
  const h = Math.floor(rest / 3600); rest -= h * 3600;
  const m = Math.floor(rest / 60);
  return { y, d, h, m, s: rest - m * 60 };
}

export const formatCountdown = (c: Countdown) =>
  `opens in ${c.y ? `${c.y}y ` : ""}${c.d}d ${pad(c.h)}h ${pad(c.m)}m ${pad(c.s)}s`;

export function formatAgo(then: number, now: number): string {
  const a = new Date(then), b = new Date(now);
  let months = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth());
  if (b.getUTCDate() < a.getUTCDate()) months--;
  const years = Math.floor(months / 12), mo = months % 12;
  const pl = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
  if (years > 0) return `${pl(years, "year")}${mo ? `, ${pl(mo, "month")}` : ""} ago`;
  if (months > 0) return `${pl(months, "month")} ago`;
  const days = Math.floor((now - then) / 86400e3);
  return days >= 1 ? `${pl(days, "day")} ago` : "today";
}

export const formatDate = (ms: number, tz?: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", ...(tz ? { timeZone: tz } : {}) }).format(ms);

export const formatTime = (ms: number, tz?: string) =>
  new Intl.DateTimeFormat("en-GB", { weekday: "short", hour: "numeric", minute: "2-digit", hour12: true, ...(tz ? { timeZone: tz } : {}) }).format(ms);

export const zoneCity = (tz: string) => (tz.split("/").pop() || tz).replace(/_/g, " ");

export const localZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
