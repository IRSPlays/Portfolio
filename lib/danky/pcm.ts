// Sony cameras save clips with raw 16-bit sound (tag "twos") that no browser will play. This reads that track straight
// out of the .mp4 so the sound can be put back when a clip is made smaller. Anything unexpected returns null.
export type Pcm = { rate: number; channels: Float32Array<ArrayBuffer>[] };
type Box = { type: string; start: number; end: number };

async function boxes(f: Blob, start: number, end: number): Promise<Box[]> {
  const out: Box[] = [];
  while (start + 8 <= end) {
    const v = new DataView(await f.slice(start, start + 16).arrayBuffer());
    const type = String.fromCharCode(...new Uint8Array(v.buffer, 4, 4));
    let size = v.getUint32(0), head = 8;
    if (size === 1) { size = Number(v.getBigUint64(8)); head = 16; } else if (size === 0) size = end - start;
    if (size < head) break;
    out.push({ type, start: start + head, end: Math.min(end, start + size) });
    start += size;
  }
  return out;
}

export async function readPcm(f: Blob, seconds: number): Promise<Pcm | null> {
  try {
    const inside = async (b: Box | undefined, type: string) => (b ? (await boxes(f, b.start, b.end)).filter((x) => x.type === type) : []);
    const [moov] = (await boxes(f, 0, f.size)).filter((b) => b.type === "moov");
    for (const trak of await inside(moov, "trak")) {
      const [mdia] = await inside(trak, "mdia"), [minf] = await inside(mdia, "minf"), [stbl] = await inside(minf, "stbl");
      if (!stbl) continue;
      const parts = new Map<string, DataView>();
      for (const b of await boxes(f, stbl.start, stbl.end)) if (["stsd", "stsc", "stco", "co64"].includes(b.type)) parts.set(b.type, new DataView(await f.slice(b.start, b.end).arrayBuffer()));
      const sd = parts.get("stsd"), sc = parts.get("stsc"), co = parts.get("stco") ?? parts.get("co64");
      if (!sd || !sc || !co || sd.byteLength < 44) continue;
      const tag = String.fromCharCode(...new Uint8Array(sd.buffer, 12, 4));
      if (tag !== "twos" && tag !== "sowt") continue;
      const n = sd.getUint16(32), bits = sd.getUint16(34), rate = sd.getUint32(40) >>> 16;
      if (bits !== 16 || n < 1 || n > 8 || rate < 8000) continue;

      const wanted = Math.floor(seconds * rate), wide = parts.has("co64") && !parts.has("stco"), chunks = co.getUint32(4), runs = sc.getUint32(4);
      const channels = Array.from({ length: Math.min(n, 2) }, () => new Float32Array(wanted));
      let got = 0;
      for (let c = 0, r = 0; c < chunks && got < wanted; c++) {
        while (r + 1 < runs && sc.getUint32(8 + (r + 1) * 12) <= c + 1) r++;
        const frames = Math.min(sc.getUint32(8 + r * 12 + 4), wanted - got), at = wide ? Number(co.getBigUint64(8 + c * 8)) : co.getUint32(8 + c * 4);
        const d = new DataView(await f.slice(at, at + frames * n * 2).arrayBuffer());
        for (let i = 0; i < frames; i++) channels.forEach((ch, k) => { ch[got + i] = d.getInt16((i * n + k) * 2, tag === "sowt") / 32768; });
        got += frames;
      }
      return got ? { rate, channels: channels.map((c) => c.subarray(0, got)) } : null;
    }
  } catch { /* not a file we understand */ }
  return null;
}
