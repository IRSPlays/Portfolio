import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { crc32, zip } from "./zip.ts";
import { readPcm } from "./pcm.ts";

test("crc32 matches the published check value", () => assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926));

test("a real unzip opens the keepsake and gets every file back", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "zip-")), at = path.join(dir, "a.zip");
  const files = [{ name: "letter.txt", blob: new Blob(["dear Danky 💙"]) }, { name: "photos/01 café.jpg", blob: new Blob([new Uint8Array(70_000).fill(3)]) }, { name: "empty.txt", blob: new Blob([]) }];
  writeFileSync(at, Buffer.from(await (await zip(files)).arrayBuffer()));
  const out = execFileSync("python3", ["-I", "-c", "import zipfile,sys,json\nz=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None\nprint(json.dumps([[i.filename,i.file_size] for i in z.infolist()]));print(z.read('letter.txt').decode())", at], { encoding: "utf8", env: { ...process.env, PYTHONIOENCODING: "utf8" } }).split("\n");
  assert.deepEqual(JSON.parse(out[0]), [["letter.txt", 15], ["photos/01 café.jpg", 70_000], ["empty.txt", 0]]);
  assert.equal(out[1], "dear Danky 💙");
});

// The smallest .mp4 with a camera-style raw sound track, split over two chunks.
function movie(tag: string, samples: number[][]) {
  const u32 = (...n: number[]) => { const b = Buffer.alloc(n.length * 4); n.forEach((x, i) => b.writeUInt32BE(x, i * 4)); return b; };
  const box = (type: string, ...body: Buffer[]) => { const b = Buffer.concat(body); return Buffer.concat([u32(b.length + 8), Buffer.from(type), b]); };
  const pcm = Buffer.alloc(samples.length * 4);
  samples.forEach(([l, r], i) => (tag === "twos" ? (pcm.writeInt16BE(l, i * 4), pcm.writeInt16BE(r, i * 4 + 2)) : (pcm.writeInt16LE(l, i * 4), pcm.writeInt16LE(r, i * 4 + 2))));
  const entry = Buffer.alloc(36); entry.writeUInt32BE(36, 0); entry.write(tag, 4); entry.writeUInt16BE(2, 24); entry.writeUInt16BE(16, 26); entry.writeUInt32BE(48000 * 65536, 32);
  const head = box("ftyp", Buffer.from("XAVC")), at = head.length + 8, half = samples.length >> 1;
  const stbl = box("stbl", box("stsd", u32(0, 1), entry), box("stsc", u32(0, 2, 1, half, 1, 2, samples.length - half, 1)), box("stco", u32(0, 2, at, at + half * 4)));
  return new Blob([Buffer.concat([head, box("mdat", pcm), box("moov", box("trak", box("mdia", box("minf", stbl))))])]);
}
test("raw camera sound is read in order across chunks, both byte orders", async () => {
  for (const tag of ["twos", "sowt"]) {
    const got = await readPcm(movie(tag, [[16384, -16384], [8192, 0], [-32768, 1], [100, 200], [300, 400]]), 10);
    assert.equal(got?.rate, 48000);
    assert.deepEqual([...got!.channels[0]].map((x) => x * 32768), [16384, 8192, -32768, 100, 300]);
    assert.deepEqual([...got!.channels[1]].map((x) => x * 32768), [-16384, 0, 1, 200, 400]);
  }
  assert.equal(await readPcm(new Blob(["not a movie at all"]), 10), null);
});
test("only the part that will be kept is read", async () => assert.equal((await readPcm(movie("twos", Array(480).fill([1, 1])), 0.005))!.channels[0].length, 240));
