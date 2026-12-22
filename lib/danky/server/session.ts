// Signed cookie that says who came in: Danky (guest) or Haziq (owner). Also hashes Danky's word.
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export type Role = "owner" | "guest";
export const COOKIE = "danky_sid";
const MAX_AGE = 180 * 24 * 3600;    // half a year, so it stays open for him on his own phone

const mac = (secret: string, data: string) => createHmac("sha256", secret).update(data).digest("base64url");
export function sign(secret: string, role: Role, now: number): string {
  const data = Buffer.from(JSON.stringify({ v: 1, r: role, iat: now })).toString("base64url");
  return `${data}.${mac(secret, data)}`;
}
export function verify(secret: string, token: string | undefined, now: number): Role | null {
  const [data, sig] = (token || "").split(".");
  if (!data || !sig) return null;
  const want = Buffer.from(mac(secret, data)), got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    const { v, r, iat } = JSON.parse(Buffer.from(data, "base64url").toString());
    return v === 1 && (r === "owner" || r === "guest") && typeof iat === "number" && now >= iat && now - iat < MAX_AGE * 1000 ? r : null;
  } catch { return null; }
}
const attrs = (secure: boolean) => `HttpOnly; SameSite=Strict; Path=/dankydanky${secure ? "; Secure" : ""}`;
export const setCookie = (token: string, secure: boolean) => `${COOKIE}=${token}; ${attrs(secure)}; Max-Age=${MAX_AGE}`;
export const clearCookie = (secure: boolean) => `${COOKIE}=; ${attrs(secure)}; Max-Age=0`;

const scrypt = (word: string, salt: Buffer) => scryptSync(word, salt, 32);
export function hashWord(word: string): string { const salt = randomBytes(16); return `${salt.toString("base64url")}.${scrypt(word, salt).toString("base64url")}`; }
export function wordMatches(word: string, stored: string): boolean {
  const [salt, hash] = stored.split(".").map((x) => Buffer.from(x, "base64url"));
  return timingSafeEqual(scrypt(word, salt), hash);
}
