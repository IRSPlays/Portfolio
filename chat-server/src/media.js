import { createWriteStream, createReadStream, statSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

export const LIMITS = { image: 15 * 1024 * 1024, voice: 10 * 1024 * 1024 };
export const TYPES = {
  image: ["image/webp", "image/jpeg", "image/png", "image/gif"],
  voice: ["audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg", "audio/aac"],
};
export const MEDIA_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const dir = (dataDir) => join(dataDir, "media");

// Streams the request body to data/media/<uuid>. Resolves {id, size} or {tooBig:true}; partial files are removed.
export function saveUpload(req, dataDir, limit) {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers["content-length"]);
    const drain = () => { req.resume(); req.on("end", () => resolve({ tooBig: true })); };
    if (declared > limit) return drain();
    const id = randomUUID(), path = join(dir(dataDir), id);
    const out = createWriteStream(path);
    let size = 0, over = false;
    req.on("data", (c) => {
      if (over) return;
      size += c.length;
      if (size > limit) { over = true; req.unpipe(out); out.destroy(); try { unlinkSync(path); } catch {} drain(); }
    });
    req.pipe(out);
    out.on("finish", () => { if (!over) resolve({ id, size }); });
    out.on("error", (e) => { if (!over) { try { unlinkSync(path); } catch {} reject(e); } });
    req.on("error", (e) => { try { unlinkSync(path); } catch {} reject(e); });
  });
}

export function removeFile(dataDir, id) {
  if (MEDIA_ID.test(id)) try { unlinkSync(join(dir(dataDir), id)); } catch {}
}

// Sends a stored file, honouring a single Range (Safari needs it for audio).
export function streamMedia(req, res, dataDir, media) {
  const path = join(dir(dataDir), media.id);
  const size = statSync(path).size;
  const base = { "content-type": media.type, "accept-ranges": "bytes", "cache-control": "private, max-age=31536000, immutable" };
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
  if (m && (m[1] || m[2])) {
    let start = m[1] ? Number(m[1]) : size - Number(m[2]);
    let end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (start < 0) start = 0;
    if (start > end || start >= size) { res.writeHead(416, { "content-range": `bytes */${size}` }); return res.end(); }
    res.writeHead(206, { ...base, "content-range": `bytes ${start}-${end}/${size}`, "content-length": end - start + 1 });
    return createReadStream(path, { start, end }).pipe(res);
  }
  res.writeHead(200, { ...base, "content-length": size });
  createReadStream(path).pipe(res);
}
