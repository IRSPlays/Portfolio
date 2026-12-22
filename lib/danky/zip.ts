// A plain .zip (nothing is recompressed: photos and clips are already as small as they get).
// Files stay as Blobs, so a big set never has to sit in memory all at once.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
export function crc32(b: Uint8Array): number { let c = ~0; for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; }

export async function zip(files: { name: string; blob: Blob }[], when = new Date()): Promise<Blob> {
  const time = (when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1);
  const date = ((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate();
  const parts: BlobPart[] = [], index: Uint8Array<ArrayBuffer>[] = [];
  let at = 0, indexSize = 0;
  for (const { name, blob } of files) {
    const n = new TextEncoder().encode(name), crc = crc32(new Uint8Array(await blob.arrayBuffer()));
    const head = (central: boolean) => {
      const b = new Uint8Array((central ? 46 : 30) + n.length), v = new DataView(b.buffer), o = central ? 2 : 0;
      v.setUint32(0, central ? 0x02014b50 : 0x04034b50, true);
      if (central) v.setUint16(4, 20, true);
      v.setUint16(4 + o, 20, true); v.setUint16(6 + o, 0x0800, true);      // names are UTF-8
      v.setUint16(10 + o, time, true); v.setUint16(12 + o, date, true);
      v.setUint32(14 + o, crc, true); v.setUint32(18 + o, blob.size, true); v.setUint32(22 + o, blob.size, true); v.setUint16(26 + o, n.length, true);
      if (central) v.setUint32(42, at, true);
      b.set(n, central ? 46 : 30);
      return b;
    };
    const h = head(false), c = head(true);
    parts.push(h, blob); index.push(c); at += h.length + blob.size; indexSize += c.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, indexSize, true); end.setUint32(16, at, true);
  return new Blob([...parts, ...index, end.buffer], { type: "application/zip" });
}
