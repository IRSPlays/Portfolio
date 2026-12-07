import type { Message, Profile } from "./types";

export const API = (process.env.NEXT_PUBLIC_CHAT_API || "http://localhost:8787").replace(/\/$/, "");
export const mediaUrl = (id: string) => `${API}/media/${id}`;

export class ApiError extends Error { constructor(public status: number, msg: string) { super(msg); } }

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(API + path, {
    ...init, credentials: "include",
    headers: init.body && typeof init.body === "string" ? { "content-type": "application/json", ...init.headers } : init.headers,
  });
  if (!res.ok) {
    let msg = res.statusText;
    try { msg = (await res.json()).error || msg; } catch {}
    throw new ApiError(res.status, msg);
  }
  return (res.status === 204 ? undefined : res.json()) as T;
}
const post = <T>(path: string, body: unknown) => call<T>(path, { method: "POST", body: JSON.stringify(body) });

export const api = {
  async me() { try { await call("/me"); return true; } catch (e) { if (e instanceof ApiError && e.status === 401) return false; throw e; } },
  async unlock(password: string): Promise<"ok" | "wrong" | "limited"> {
    try { await post("/auth", { password }); return "ok"; }
    catch (e) { if (e instanceof ApiError && e.status === 429) return "limited"; if (e instanceof ApiError && e.status === 401) return "wrong"; throw e; }
  },
  logout: () => call("/logout", { method: "POST" }),
  profiles: () => call<Profile[]>("/profiles"),
  createProfile: (p: Omit<Profile, "id">) => post<Profile>("/profiles", p),
  messages(q: { before?: number; after?: number } = {}) {
    const qs = new URLSearchParams(Object.entries(q).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)]));
    return call<{ messages: Message[]; reads: Record<string, number> }>(`/messages?${qs}`);
  },
  sendText: (m: { clientId: string; profileId: string; text: string; replyTo: number | null }) => post<Message>("/messages", { ...m, kind: "text" }),
  remove: (id: number, profileId: string) => call<Message>(`/messages/${id}?profileId=${encodeURIComponent(profileId)}`, { method: "DELETE" }),
  react: (id: number, profileId: string, emoji: string) => post<Message>(`/messages/${id}/react`, { profileId, emoji }),

  // XHR (not fetch) so the bubble can show upload progress.
  upload(blob: Blob, meta: { kind: "image" | "voice"; clientId: string; profileId: string; replyTo: number | null;
    width?: number; height?: number; duration?: number; peaks?: number[] }, onProgress: (f: number) => void): Promise<Message> {
    const { peaks, ...rest } = meta;
    const qs = new URLSearchParams(Object.entries(rest).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)]));
    return new Promise((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open("POST", `${API}/media?${qs}`);
      x.withCredentials = true;
      x.setRequestHeader("content-type", blob.type || "application/octet-stream");
      if (peaks) x.setRequestHeader("x-peaks", JSON.stringify(peaks));
      x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
      x.onload = () => {
        if (x.status === 200) return resolve(JSON.parse(x.responseText));
        let msg = "upload failed"; try { msg = JSON.parse(x.responseText).error || msg; } catch {}
        reject(new ApiError(x.status, msg));
      };
      x.onerror = () => reject(new ApiError(0, "network error"));
      x.send(blob);
    });
  },
};
