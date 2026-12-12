import { test } from "node:test";
import assert from "node:assert/strict";
import { chooseDraft } from "./draft.ts";

const doc = { type: "doc" as const, content: [] };
test("no local copy, or a clean one: use the server", () => {
  assert.equal(chooseDraft(null, 100), "server");
  assert.equal(chooseDraft({ title: "", doc, dirty: false, base: 100, at: 90 }, 100), "server");
});
test("unsent words on top of the server's current version: use them", () => {
  assert.equal(chooseDraft({ title: "", doc, dirty: true, base: 100, at: 150 }, 100), "local");
});
test("unsent words but the server moved on (another device): conflict, never overwrite", () => {
  assert.equal(chooseDraft({ title: "", doc, dirty: true, base: 100, at: 150 }, 200), "conflict");
  assert.equal(chooseDraft({ title: "", doc, dirty: true, at: 150 } as never, 200), "conflict");
});
