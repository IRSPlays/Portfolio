// The letter body format, shared by the editor, the renderer and the server. Anything outside this set is dropped.
export type Mark = { type: "bold" | "italic" | "underline" };
export type DocNode = { type: string; attrs?: Record<string, unknown>; content?: DocNode[]; text?: string; marks?: Mark[] };
export type Doc = { type: "doc"; content: DocNode[] };
export type PhotoSize = "small" | "wide" | "full";

const MARKS = new Set(["bold", "italic", "underline"]);
const BLOCKS = new Set(["paragraph", "heading", "blockquote", "horizontalRule", "photo"]);
const INLINE = new Set(["text", "hardBreak"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const obj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);

export const emptyDoc = (): Doc => ({ type: "doc", content: [{ type: "paragraph" }] });

function inline(n: unknown): DocNode | null {
  if (!obj(n) || !INLINE.has(n.type as string)) return null;
  if (n.type === "hardBreak") return { type: "hardBreak" };
  if (typeof n.text !== "string" || !n.text) return null;
  const marks = Array.isArray(n.marks) ? n.marks.filter((m) => obj(m) && MARKS.has(m.type as string)).map((m) => ({ type: (m as Mark).type })) : [];
  return marks.length ? { type: "text", text: n.text, marks } : { type: "text", text: n.text };
}

const inlines = (c: unknown) => (Array.isArray(c) ? c.map(inline).filter(Boolean) as DocNode[] : []);

function block(n: unknown, depth = 0): DocNode | null {
  if (!obj(n) || !BLOCKS.has(n.type as string)) return null;
  switch (n.type) {
    case "paragraph": { const c = inlines(n.content); return c.length ? { type: "paragraph", content: c } : { type: "paragraph" }; }
    case "heading": return { type: "heading", attrs: { level: 2 }, content: inlines(n.content) };
    case "horizontalRule": return { type: "horizontalRule" };
    case "blockquote": {
      if (depth > 0) return null;
      const c = Array.isArray(n.content) ? n.content.map((x) => block(x, depth + 1)).filter((x) => x && x.type === "paragraph") as DocNode[] : [];
      return { type: "blockquote", content: c.length ? c : [{ type: "paragraph" }] };
    }
    case "photo": {
      const a = obj(n.attrs) ? n.attrs : {};
      if (typeof a.photoId !== "string" || !UUID.test(a.photoId)) return null;
      const size = a.size === "small" || a.size === "full" ? a.size : "wide";
      const tilt = Math.max(-4, Math.min(4, Number(a.tilt) || 0));
      const caption = typeof a.caption === "string" ? a.caption.slice(0, 200) : "";
      return { type: "photo", attrs: { photoId: a.photoId.toLowerCase(), caption, size, tilt } };
    }
  }
  return null;
}

export function sanitizeDoc(x: unknown): Doc {
  if (!obj(x) || x.type !== "doc" || !Array.isArray(x.content)) return emptyDoc();
  const content = x.content.map((n) => block(n)).filter(Boolean) as DocNode[];
  return content.length ? { type: "doc", content } : emptyDoc();
}

export function docStats(d: Doc): { words: number; photos: number; photoIds: string[] } {
  let words = 0; const photoIds: string[] = [];
  let buf = "";
  const walk = (n: DocNode) => {
    if (n.type === "text") buf += n.text;
    if (n.type === "photo") photoIds.push(n.attrs!.photoId as string);
    n.content?.forEach(walk);
    if (n.type !== "text") { words += buf.split(/\s+/).filter(Boolean).length; buf = ""; }
  };
  d.content.forEach(walk);
  words += buf.split(/\s+/).filter(Boolean).length;
  return { words, photos: photoIds.length, photoIds };
}

// Drops photo nodes whose id isn't in `allowed` (a letter may only show its own photos).
export function keepPhotos(d: Doc, allowed: Set<string>): Doc {
  return { type: "doc", content: d.content.filter((n) => n.type !== "photo" || allowed.has(n.attrs!.photoId as string)) };
}
