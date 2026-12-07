// Run: node --experimental-strip-types --test lib/chat/sync.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { syncQuery } from "./sync.ts";

test("no history yet → load the latest page, never after=0", () => {
  assert.deepEqual(syncQuery([]), {});
});
test("history loaded → refetch the whole loaded window so missed deletes/reactions apply", () => {
  assert.deepEqual(syncQuery([{ id: 40 }, { id: 41 }, { id: 90 }]), { after: 39 });
});
