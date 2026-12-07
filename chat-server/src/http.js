import { checkPassword, createLimiter, signSession, verifySession, sessionCookie, clearCookie, readCookie, COOKIE } from "./auth.js";

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
export const fail = (status, msg = "") => { throw new HttpError(status, msg); };

export const clientIp = (req) => (req.headers["x-forwarded-for"]?.split(",")[0].trim()) || req.socket.remoteAddress || "?";
export const hasSession = (req, cfg) => verifySession(readCookie(req.headers.cookie, COOKIE), cfg.secret);

export function readJson(req, limit = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", (c) => { size += c.length; if (size > limit) { reject(new HttpError(413, "too big")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks)) : {}); } catch { reject(new HttpError(400, "bad json")); } });
    req.on("error", reject);
  });
}

function send(res, status, body, headers = {}) {
  if (body === undefined) { res.writeHead(status, headers); res.end(); return; }
  const data = JSON.stringify(body);
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers });
  res.end(data);
}

const HEX = /^#[0-9a-f]{6}$/i;
function validProfile(b) {
  const name = typeof b.name === "string" ? b.name.trim() : "";
  if (name.length < 1 || name.length > 24) fail(400, "name must be 1–24 characters");
  if (typeof b.color !== "string" || !HEX.test(b.color)) fail(400, "color must be #rrggbb");
  const emoji = typeof b.emoji === "string" ? b.emoji.trim() : "";
  if (!emoji || [...emoji].length > 8) fail(400, "emoji required");
  return { name, color: b.color.toLowerCase(), emoji };
}

// routes: [method, regex, handler(ctx), {public}]
export function createApp(cfg, store, hub, extraRoutes = []) {
  const limiter = createLimiter({ max: 5, windowMs: 10 * 60 * 1000 });
  const routes = [
    ["POST", /^\/auth$/, async ({ req, res }) => {
      const ip = clientIp(req);
      if (!limiter.hit(ip)) fail(429, "too many tries, wait a bit");
      const { password } = await readJson(req);
      if (!checkPassword(password, cfg.password)) fail(401, "wrong password");
      limiter.reset(ip);
      send(res, 204, undefined, { "set-cookie": sessionCookie(signSession(cfg.secret), cfg) });
    }, { public: true }],
    ["POST", /^\/logout$/, ({ res }) => send(res, 204, undefined, { "set-cookie": clearCookie(cfg) }), { public: true }],
    ["GET", /^\/me$/, ({ res }) => send(res, 200, { ok: true })],
    ["GET", /^\/profiles$/, ({ res }) => send(res, 200, store.listProfiles())],
    ["POST", /^\/profiles$/, async ({ req, res }) => send(res, 200, store.createProfile(validProfile(await readJson(req))))],
    ...extraRoutes.map((r) => r({ cfg, store, hub, send })).flat(),
  ];

  return async function handler(req, res) {
    const origin = req.headers.origin;
    if (origin && cfg.origins.includes(origin)) {
      res.setHeader("access-control-allow-origin", origin);
      res.setHeader("access-control-allow-credentials", "true");
      res.setHeader("vary", "Origin");
    }
    if (req.method === "OPTIONS") {
      return send(res, 204, undefined, {
        "access-control-allow-methods": "GET, POST, DELETE, OPTIONS",
        "access-control-allow-headers": "content-type, x-peaks",
        "access-control-max-age": "600",
      });
    }
    const url = new URL(req.url, "http://x");
    try {
      for (const [method, re, fn, opts = {}] of routes) {
        const m = url.pathname.match(re);
        if (!m || method !== req.method) continue;
        if (!opts.public && !hasSession(req, cfg)) fail(401, "locked");
        return await fn({ req, res, url, params: m.slice(1) });
      }
      fail(404, "not found");
    } catch (e) {
      if (res.headersSent) { res.destroy(); return; }
      if (e instanceof HttpError) return send(res, e.status, { error: e.message });
      console.error(e);
      send(res, 500, { error: "server error" });
    }
  };
}
