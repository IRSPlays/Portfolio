// Run: node --experimental-strip-types --test lib/chat/media.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { pickMime, computePeaks, fitWithin } from "./media.ts";

test("pickMime prefers AAC/MP4 (plays everywhere), then webm/opus, then plain mp4; empty when nothing fits", () => {
  assert.equal(pickMime(() => true), "audio/mp4;codecs=mp4a.40.2");
  assert.equal(pickMime((t) => !t.includes("mp4a")), "audio/webm;codecs=opus");
  assert.equal(pickMime((t) => t.startsWith("audio/mp4")), "audio/mp4;codecs=mp4a.40.2");
  assert.equal(pickMime((t) => t === "audio/mp4"), "audio/mp4");
  assert.equal(pickMime((t) => t.startsWith("audio/ogg")), "audio/ogg;codecs=opus");
  assert.equal(pickMime(() => false), "");
});

test("computePeaks gives n bars normalised to 0..1", () => {
  const data = new Float32Array(4800);
  for (let i = 0; i < data.length; i++) data[i] = i < 2400 ? 0.1 * Math.sin(i) : 0.5 * Math.sin(i);
  const p = computePeaks(data, 48);
  assert.equal(p.length, 48);
  assert.ok(p.every((x) => x >= 0 && x <= 1));
  assert.equal(Math.max(...p), 1);
  assert.ok(p[0] < p[47]);
});

test("computePeaks on silence is all zero, on tiny input still n bars", () => {
  assert.deepEqual(computePeaks(new Float32Array(1000), 4), [0, 0, 0, 0]);
  assert.equal(computePeaks(new Float32Array(3), 48).length, 48);
});

test("fitWithin keeps aspect and caps the longest side", () => {
  assert.deepEqual(fitWithin(4000, 3000, 2048), { width: 2048, height: 1536 });
  assert.deepEqual(fitWithin(1000, 3000, 2048), { width: 683, height: 2048 });
  assert.deepEqual(fitWithin(800, 600, 2048), { width: 800, height: 600 });
});
