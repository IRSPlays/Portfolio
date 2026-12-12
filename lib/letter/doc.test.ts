import { test } from "node:test";
import assert from "node:assert/strict";
import { sanitizeDoc, docStats, emptyDoc } from "./doc.ts";

const PID = "0b9a6d6e-3a8b-4c49-9a1f-2f9c1b7d4e10";

test("sanitizeDoc drops unknown nodes/attrs", () => {
  const out = sanitizeDoc({
    type: "doc",
    content: [
      { type: "script", content: [{ type: "text", text: "alert(1)" }] },
      { type: "paragraph", attrs: { onclick: "x" }, content: [{ type: "text", text: "hi", marks: [{ type: "bold" }, { type: "link", attrs: { href: "javascript:x" } }] }] },
      { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Head" }] },
      { type: "photo", attrs: { photoId: PID, caption: "c".repeat(500), size: "huge", tilt: 99, src: "http://evil" } },
      { type: "photo", attrs: { photoId: "not-a-uuid" } },
    ],
  });
  assert.equal(JSON.stringify(out).includes("script"), false);
  assert.equal(JSON.stringify(out).includes("javascript"), false);
  const [p, h, ph] = out.content;
  assert.equal(out.content.length, 3);
  assert.equal(p.type, "paragraph"); assert.equal(p.attrs, undefined);
  assert.deepEqual(p.content![0].marks, [{ type: "bold" }]);
  assert.deepEqual(h.attrs, { level: 2 });
  assert.equal(ph.attrs!.tilt, 4);
  assert.equal((ph.attrs!.caption as string).length, 200);
  assert.equal(ph.attrs!.size, "wide");
  assert.equal("src" in ph.attrs!, false);
});

test("sanitizeDoc of non-object returns emptyDoc()", () => {
  assert.deepEqual(sanitizeDoc("nope"), emptyDoc());
  assert.deepEqual(sanitizeDoc(null), emptyDoc());
  assert.deepEqual(sanitizeDoc({ type: "doc", content: "x" }), emptyDoc());
});

test("docStats counts words across nested text and photos", () => {
  const d = sanitizeDoc({ type: "doc", content: [
    { type: "paragraph", content: [{ type: "text", text: "one two " }, { type: "text", text: "three", marks: [{ type: "italic" }] }] },
    { type: "blockquote", content: [{ type: "paragraph", content: [{ type: "text", text: "four  five" }] }] },
    { type: "photo", attrs: { photoId: PID, caption: "not counted", size: "small", tilt: 1 } },
  ] });
  assert.deepEqual(docStats(d), { words: 5, photos: 1, photoIds: [PID] });
});
