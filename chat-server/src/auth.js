import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const sha = (s) => createHash("sha256").update(String(s)).digest();
const b64 = (buf) => Buffer.from(buf).toString("base64url");
export const COOKIE = "chat_sid";
const MAX_AGE = 60 * 60 * 24 * 30;

// Hashing both sides first makes the compare constant-time whatever the lengths.
export function checkPassword(input, password) {
  if (typeof input !== "string" || !input) return false;
  return timingSafeEqual(sha(input), sha(password));
}

// Fixed window per key: `max` tries per `windowMs`. hit() returns false once the key is over the limit.
export function createLimiter({ max = 5, windowMs = 600000, now = Date.now } = {}) {
  const hits = new Map();
  return {
    hit(key) {
      const t = now(), e = hits.get(key);
      if (!e || t - e.start > windowMs) { hits.set(key, { start: t, n: 1 }); return true; }
      e.n++;
      return e.n <= max;
    },
    reset(key) { hits.delete(key); },
  };
}

const mac = (payload, secret) => createHmac("sha256", secret).update(payload).digest();
export function signSession(secret, now = Date.now()) {
  const payload = b64(JSON.stringify({ v: 1, iat: now }));
  return `${payload}.${b64(mac(payload, secret))}`;
}
export function verifySession(token, secret) {
  if (typeof token !== "string") return false;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;
  const want = mac(payload, secret), got = Buffer.from(sig, "base64url");
  if (got.length !== want.length || !timingSafeEqual(got, want)) return false;
  try {
    const p = JSON.parse(Buffer.from(payload, "base64url").toString());
    return p.v === 1 && typeof p.iat === "number" && Date.now() - p.iat < MAX_AGE * 1000;
  } catch { return false; }
}

const flags = (cfg, maxAge) => ["Path=/", "HttpOnly", "Secure", "SameSite=Lax", `Max-Age=${maxAge}`, ...(cfg.cookieDomain ? [`Domain=${cfg.cookieDomain}`] : [])].join("; ");
export const sessionCookie = (token, cfg) => `${COOKIE}=${token}; ${flags(cfg, MAX_AGE)}`;
export const clearCookie = (cfg) => `${COOKIE}=; ${flags(cfg, 0)}`;

export function readCookie(header, name) {
  if (!header) return null;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}
