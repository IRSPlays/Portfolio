// Browser-side media helpers: voice format choice, waveform bars, image shrinking.

// AAC in MP4 first: every browser (old iPhones included) can play it. Then Opus (Chrome/Firefox without AAC encoding),
// then whatever MP4 the browser makes. "" = let the browser pick.
const VOICE_TYPES = ["audio/mp4;codecs=mp4a.40.2", "audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4"];
export function pickMime(isSupported: (t: string) => boolean): string {
  return VOICE_TYPES.find((t) => isSupported(t)) ?? "";
}

// Peak amplitude per bucket, scaled so the loudest bar is 1.
export function computePeaks(data: Float32Array, n = 48): number[] {
  const out = new Array<number>(n).fill(0);
  const per = data.length / n;
  for (let b = 0; b < n; b++) {
    const start = Math.floor(b * per), end = Math.max(start + 1, Math.floor((b + 1) * per));
    let max = 0;
    for (let i = start; i < end && i < data.length; i++) max = Math.max(max, Math.abs(data[i]));
    out[b] = max;
  }
  const top = Math.max(...out);
  return top > 0 ? out.map((x) => Math.round((x / top) * 1000) / 1000) : out;
}

export function fitWithin(w: number, h: number, max: number) {
  const k = Math.min(1, max / Math.max(w, h));
  return { width: Math.round(w * k), height: Math.round(h * k) };
}

// Re-encode to WebP with the longest side ≤ 2048 px. GIFs pass through so they keep animating.
export async function compressImage(file: Blob): Promise<{ blob: Blob; width: number; height: number }> {
  const bmp = await createImageBitmap(file);
  const { width, height } = fitWithin(bmp.width, bmp.height, 2048);
  if (file.type === "image/gif") { bmp.close(); return { blob: file, width, height }; }
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, width, height);
  bmp.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.86));
  // Older Safari can't encode WebP and hands back PNG or null: fall back to JPEG.
  if (blob && blob.type === "image/webp") return { blob, width, height };
  const jpg = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.88));
  return { blob: jpg ?? file, width, height };
}

export async function peaksOf(blob: Blob, n = 48): Promise<number[]> {
  try {
    const ctx = new AudioContext();
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
    void ctx.close();
    return computePeaks(buf.getChannelData(0), n);
  } catch { return new Array(n).fill(0.3); }
}
