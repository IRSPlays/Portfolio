// What the page holds: one letter, and an ordered list of photos and clips with a note on the back of each.
export const MAX_ITEMS = 36;      // 4 on the washing line, 15 in the bridge, 17 floating on the water
export const MAX_BACK = 280, MAX_LETTER = 20_000, MAX_REPLY = 4000, MIN_WORD = 4;
export const PART = 3_500_000;    // bytes per upload request (Vercel refuses bodies over 4.5 MB)
export const MAX_BYTES = 28_000_000;

export type Item = { id: string; back: string };
export type Media = { id: string; kind: "photo" | "video"; type: string; w: number; h: number; size: number };
export type Shown = Media & { back: string };
export type Reply = { id: string; text: string; at: number };
export type Content = { letter: string; items: Shown[] };
export type Owned = Content & { openAt: number | null; hasWord: boolean; replies: Reply[] };
export type Me = { role: "owner" | "guest" | null };

const text = (x: unknown, max: number) => (typeof x === "string" ? x.replace(/\r\n?/g, "\n").slice(0, max) : "");
export const cleanLetter = (x: unknown) => text(x, MAX_LETTER);
export const cleanReply = (x: unknown) => text(x, MAX_REPLY).trim();

export function cleanItems(x: unknown, known: Set<string>): Item[] {
  if (!Array.isArray(x)) return [];
  const seen = new Set<string>(), out: Item[] = [];
  for (const it of x) {
    const id = it && typeof it === "object" ? (it as Item).id : null;
    if (typeof id !== "string" || !known.has(id) || seen.has(id) || out.length >= MAX_ITEMS) continue;
    seen.add(id); out.push({ id, back: text((it as Item).back, MAX_BACK) });
  }
  return out;
}

// Capitals, spacing and phone autocorrect shouldn't keep him out.
export const plainWord = (s: string) => s.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ").replace(/[’‘]/g, "'");
