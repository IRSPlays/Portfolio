// Gets full-size camera files ready in Haziq's browser: smaller photos, shorter clips, and a small version of each for the scene.
import { readPcm } from "./pcm.ts";

export type Ready = { full: Blob; small: Blob; w: number; h: number };
export const CLIP_SECONDS = 30;
const AS_IS = 12_000_000;

const draw = (src: CanvasImageSource, w: number, h: number, longest: number) => {
  const k = Math.min(1, longest / Math.max(w, h)), c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  const x = c.getContext("2d")!; x.imageSmoothingQuality = "high"; x.drawImage(src, 0, 0, c.width, c.height);
  return c;
};
const jpeg = (c: HTMLCanvasElement, q: number) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("This browser ran out of memory. Try fewer at once."))), "image/jpeg", q));

export async function prepare(f: File, step: (done: number) => void): Promise<Ready> {
  return f.type.startsWith("video/") || /\.(mp4|mov|m4v|webm)$/i.test(f.name) ? clip(f, step) : photo(f);
}

async function photo(f: File): Promise<Ready> {
  const u = URL.createObjectURL(f), im = new Image();
  try {
    im.src = u;
    await im.decode().catch(() => { throw new Error("This photo can’t be opened here. Export it as a JPG first."); });
    const w = im.naturalWidth, h = im.naturalHeight, big = draw(im, w, h, 2048);        // already turned the right way up
    return { full: await jpeg(big, 0.88), small: await jpeg(draw(big, big.width, big.height, 900), 0.82), w: big.width, h: big.height };
  } finally { URL.revokeObjectURL(u); }
}

const once = (el: HTMLMediaElement, ev: string, ms = 20_000) => new Promise<void>((ok, no) => {
  const t = setTimeout(() => no(new Error("timed out")), ms);
  el.addEventListener(ev, () => { clearTimeout(t); ok(); }, { once: true });
  el.addEventListener("error", () => { clearTimeout(t); no(new Error("unreadable")); }, { once: true });
});

async function clip(f: File, step: (done: number) => void): Promise<Ready> {
  const u = URL.createObjectURL(f), v = document.createElement("video");
  v.playsInline = true; v.preload = "auto"; v.muted = true;
  try {
    const ready = once(v, "loadeddata");
    v.src = u;
    await ready.catch(() => { throw new Error("This browser can’t read that clip. Try Chrome or Edge, or export it as an ordinary H.264 MP4."); });
    if (!v.videoWidth) throw new Error("There’s no picture in that clip.");
    const w = v.videoWidth, h = v.videoHeight, seconds = Math.min(CLIP_SECONDS, v.duration || CLIP_SECONDS);
    if (v.duration > 0.4) { const s = once(v, "seeked"); v.currentTime = Math.min(0.3, v.duration / 3); await s; }
    const small = await jpeg(draw(v, w, h, 900), 0.82), pcm = await readPcm(f, seconds);
    if (!pcm && f.size <= AS_IS && /^video\/(mp4|webm)$/.test(f.type)) return { full: f, small, w, h };
    const out = await shrink(v, w, h, seconds, pcm, step);
    return { full: out.blob, small, w: out.w, h: out.h };
  } finally { v.pause(); v.removeAttribute("src"); v.load(); URL.revokeObjectURL(u); }
}

// Plays the clip once, quietly, and records a 720p copy with its sound.
async function shrink(v: HTMLVideoElement, w: number, h: number, seconds: number, pcm: Awaited<ReturnType<typeof readPcm>>, step: (d: number) => void) {
  const type = ["video/mp4;codecs=avc1.4D401F,mp4a.40.2", "video/mp4;codecs=avc1.42E01F,mp4a.40.2", "video/mp4;codecs=avc1.42E01F,opus", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t));
  if (!type) throw new Error("This browser can’t make clips smaller. Try Chrome or Edge.");
  const k = Math.min(1, 1280 / Math.max(w, h)), c = document.createElement("canvas"), x = c.getContext("2d", { alpha: false })!;
  c.width = Math.round((w * k) / 2) * 2; c.height = Math.round((h * k) / 2) * 2;
  if (v.currentTime > 0) { const s = once(v, "seeked"); v.currentTime = 0; await s; }
  x.drawImage(v, 0, 0, c.width, c.height);

  const ac = new AudioContext(), to = ac.createMediaStreamDestination();
  let begin = () => {};
  try {
    await ac.resume();
    if (pcm) {
      const b = ac.createBuffer(pcm.channels.length, pcm.channels[0].length, pcm.rate), s = ac.createBufferSource();
      pcm.channels.forEach((d, i) => b.copyToChannel(d, i));
      s.buffer = b; s.connect(to); begin = () => s.start();
    } else { v.muted = false; ac.createMediaElementSource(v).connect(to); }        // goes to the recording, not the speakers
    const rec = new MediaRecorder(new MediaStream([...c.captureStream(30).getVideoTracks(), ...to.stream.getAudioTracks()]), { mimeType: type, videoBitsPerSecond: 4_000_000, audioBitsPerSecond: 128_000 });
    const bits: Blob[] = [], done = new Promise<void>((ok, no) => { rec.onstop = () => ok(); rec.onerror = () => no(new Error("That clip couldn’t be made smaller.")); });
    rec.ondataavailable = (e) => { if (e.data.size) bits.push(e.data); };
    rec.start(1000);
    await v.play(); begin();
    await new Promise<void>((ok) => {
      const limit = setTimeout(ok, (seconds * 1.5 + 8) * 1000);
      const tick = () => {
        x.drawImage(v, 0, 0, c.width, c.height); step(Math.min(1, v.currentTime / seconds));
        if (v.ended || v.currentTime >= seconds) { clearTimeout(limit); ok(); } else setTimeout(tick, 1000 / 40);
      };
      tick();
    });
    v.pause(); rec.stop(); await done;
    const blob = new Blob(bits, { type: type.split(";")[0] });
    if (blob.size < 1000) throw new Error("That clip came out empty. Try it again with this tab in front.");
    return { blob, w: c.width, h: c.height };
  } finally { ac.close(); }
}
