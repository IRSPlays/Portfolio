// Where a letter stands right now. Everything that decides whether a body may be shown goes through here.
export type LockState = "draft" | "sealed" | "waiting" | "ready" | "opened";
export const BREAK_DELAY_MS = 24 * 3600 * 1000;

export type LockInput = {
  status: "draft" | "sealed"; revealAt: number | null; openWhen: string | null;
  breakRequestedAt: number | null; openedAt: number | null;
};

export function lockState(l: LockInput, now: number): LockState {
  if (l.status === "draft") return "draft";
  if (l.revealAt == null) return "sealed"; // open-when letter nobody has broken yet
  if (now < l.revealAt) return l.openWhen && l.breakRequestedAt != null ? "waiting" : "sealed";
  return l.openedAt != null ? "opened" : "ready";
}

export const isReadable = (s: LockState) => s === "draft" || s === "ready" || s === "opened";

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
export const conditionMatches = (condition: string, typed: string) => norm(condition) !== "" && norm(condition) === norm(typed);
