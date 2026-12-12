// AES-256-GCM boxes: iv(12) | tag(16) | ciphertext. Used for letter bodies, postscripts and photo bytes at rest.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export function keyFrom(b64: string): Buffer {
  const k = Buffer.from(b64 || "", "base64");
  if (k.length !== 32) throw new Error("LETTER_KEY must be 32 bytes, base64-encoded");
  return k;
}

export function encrypt(key: Buffer, plain: Buffer): Buffer {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([c.update(plain), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]);
}

export function decrypt(key: Buffer, box: Buffer): Buffer {
  const d = createDecipheriv("aes-256-gcm", key, box.subarray(0, 12));
  d.setAuthTag(box.subarray(12, 28));
  return Buffer.concat([d.update(box.subarray(28)), d.final()]);
}
