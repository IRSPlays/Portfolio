// Builds the API once per server process from env. Route handlers call getApi().
import { readFileSync } from "node:fs";
import { getSql } from "./db.ts";
import { createStore } from "./store.ts";
import { createBlobs } from "./blobs.ts";
import { keyFrom } from "./crypto.ts";
import { createApi, type Api } from "./api.ts";

function clock(env: NodeJS.ProcessEnv): () => number {
  // e2e hook: shift the server clock by the ms in a file. Never honoured in production.
  const file = env.NODE_ENV !== "production" ? env.LETTER_FAKE_NOW_FILE : undefined;
  if (!file) return Date.now;
  return () => { try { return Date.now() + (Number(readFileSync(file, "utf8").trim()) || 0); } catch { return Date.now(); } };
}

let api: Promise<Api> | null = null;
export function getApi(): Promise<Api> {
  if (!api) {
    api = (async () => {
      const env = process.env;
      if (!env.LETTER_PASSWORD || !env.LETTER_SESSION_SECRET || !env.LETTER_KEY) throw new Error("letter is not configured");
      const store = createStore(await getSql(env));
      await store.ensureSchema();
      return createApi({
        store, blobs: createBlobs(env), key: keyFrom(env.LETTER_KEY), password: env.LETTER_PASSWORD,
        secret: env.LETTER_SESSION_SECRET, secure: env.NODE_ENV === "production", now: clock(env),
      });
    })();
    api.catch(() => { api = null; });
  }
  return api;
}

type Name = keyof Api;
type Ctx = { params: Promise<Record<string, string>> };
// Turns an API handler name into a Next route handler, with a JSON 500 if the letter space isn't set up.
export function route(name: Name) {
  return async (req: Request, ctx?: Ctx) => {
    try {
      const params = ctx ? await ctx.params : {};
      return await (await getApi())[name](req, params);
    } catch (e) {
      console.error("[letter]", e);
      const msg = e instanceof Error && e.message === "letter is not configured" ? e.message : "something went wrong";
      return new Response(JSON.stringify({ error: msg }), { status: 500, headers: { "content-type": "application/json", "cache-control": "private, no-store" } });
    }
  };
}
