import { test } from "node:test";
import assert from "node:assert/strict";
import { places } from "./places.js";

test("every photo gets its own place, met in the order Haziq chose", () => {
  for (let n = 0; n <= 36; n++) {
    const p = places(n);
    assert.equal(p.length, n);
    assert.equal(new Set(p.map((x) => x.on + x.i)).size, n, `${n} photos share a place`);
    const bridge = p.filter((x) => x.on === "bridge").map((x) => x.i);
    assert.ok(bridge.every((i, k) => i >= 0 && i < 15 && (!k || i > bridge[k - 1])), `${n}: bridge out of order`);
    assert.deepEqual(p.slice(0, 4).map((x) => x.on), Array(Math.min(4, n)).fill("line"));
    assert.equal(p.some((x) => x.on === "water"), n > 19);
  }
});
