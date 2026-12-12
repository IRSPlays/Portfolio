// Signed session cookie for /letter. The signed issue time is checked too, so a stolen cookie can't outlive 30 days.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const COOKIE = "letter_sid";
export const MAX_AGE = 30 * 24 * 3600;

const mac = (secret: string, data: string) => createHmac("sha256", secret).update(data).digest("base64url");

export function signSession(secret: string, now: number): string {
  const data = Buffer.from(JSON.stringify({ v: 1, iat: now })).toString("base64url");
  return `${data}.${mac(secret, data)}`;
}

export function verifySession(secret: string, token: string | undefined, now: number): boolean {
  if (!token) return false;
  const [data, sig] = token.split(".");
  if (!data || !sig) return false;
  const want = Buffer.from(mac(secret, data)), got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return false;
  try {
    const { v, iat } = JSON.parse(Buffer.from(data, "base64url").toString());
    return v === 1 && typeof iat === "number" && now - iat >= 0 && now - iat < MAX_AGE * 1000;
  } catch { return false; }
}

export function checkPassword(given: string, expected: string): boolean {
  const a = createHash("sha256").update(String(given)).digest(), b = createHash("sha256").update(String(expected)).digest();
  return timingSafeEqual(a, b);
}

const attrs = (secure: boolean) => `HttpOnly; SameSite=Strict; Path=/letter${secure ? "; Secure" : ""}`;
export const sessionCookie = (token: string, secure: boolean) => `${COOKIE}=${token}; ${attrs(secure)}; Max-Age=${MAX_AGE}`;
export const clearCookie = (secure: boolean) => `${COOKIE}=; ${attrs(secure)}; Max-Age=0`;

export function readCookie(header: string | null, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return undefined;
}
