// Builds the API once per server process. It runs on what /letter already has (database, photo store, secrets), with
// its own derived keys, so nothing new has to be set up. DANKY_EDIT_PASSWORD is optional; without it, Haziq edits with LETTER_PASSWORD.
import { createHmac, hkdfSync } from "node:crypto";
import { getSql } from "../../letter/server/db.ts";
import { createBlobs } from "../../letter/server/blobs.ts";
import { keyFrom } from "../../letter/server/crypto.ts";
import { createStore } from "./store.ts";
import { createApi, type Api } from "./api.ts";

let api: Promise<Api> | null = null;
function getApi(): Promise<Api> {
  if (!api) {
    api = (async () => {
      const env = process.env, ownerPassword = env.DANKY_EDIT_PASSWORD || env.LETTER_PASSWORD;
      if (!ownerPassword || !env.LETTER_SESSION_SECRET || !env.LETTER_KEY) throw new Error("not configured");
      const store = createStore(await getSql(env));
      await store.ensureSchema();
      return createApi({
        store, blobs: createBlobs(env, "danky"), ownerPassword, now: Date.now, secure: env.NODE_ENV === "production",
        key: Buffer.from(hkdfSync("sha256", keyFrom(env.LETTER_KEY), "", "danky/v1", 32)),
        secret: createHmac("sha256", env.LETTER_SESSION_SECRET).update("danky/v1").digest("base64url"),
      });
    })();
    api.catch(() => { api = null; });
  }
  return api;
}

type Ctx = { params: Promise<Record<string, string>> };
export function route(name: keyof Api) {
  return async (req: Request, ctx?: Ctx) => {
    try { return await (await getApi())[name](req, ctx ? await ctx.params : {}); }
    catch (e) {
      console.error("[dankydanky]", e);
      const error = e instanceof Error && e.message === "not configured" ? e.message : "something went wrong";
      return new Response(JSON.stringify({ error }), { status: 500, headers: { "content-type": "application/json", "cache-control": "private, no-store" } });
    }
  };
}
