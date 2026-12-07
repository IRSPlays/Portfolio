import { fail, readJson } from "./http.js";
import { LIMITS, TYPES, MEDIA_ID, saveUpload, removeFile, streamMedia } from "./media.js";

const int = (v) => (v == null || v === "" ? null : Number.isInteger(Number(v)) ? Number(v) : NaN);

// Message + media routes, plugged into createApp as extra routes.
export const messageRoutes = ({ cfg, store, hub, send }) => {
  const profileOf = (id) => store.getProfile(id) || fail(400, "unknown profile");
  const replyOf = (v) => {
    const id = int(v);
    if (id === null) return null;
    if (Number.isNaN(id) || !store.getMessage(id)) fail(400, "bad replyTo");
    return id;
  };
  const clientIdOf = (v) => (typeof v === "string" && v.length >= 1 && v.length <= 64 ? v : fail(400, "clientId required"));

  return [
    ["GET", /^\/messages$/, ({ url, res }) => {
      const before = int(url.searchParams.get("before")), after = int(url.searchParams.get("after"));
      const limit = Math.min(Math.max(int(url.searchParams.get("limit")) || 50, 1), 200);
      send(res, 200, { messages: store.listMessages({ before: before ?? undefined, after: after ?? undefined, limit }), reads: store.getReads() });
    }],

    ["POST", /^\/messages$/, async ({ req, res }) => {
      const b = await readJson(req);
      const clientId = clientIdOf(b.clientId);
      profileOf(b.profileId);
      const text = typeof b.text === "string" ? b.text.trim() : "";
      if (!text || text.length > 4000) fail(400, "text must be 1–4000 characters");
      const m = store.addMessage({ clientId, profileId: b.profileId, kind: "text", text, replyTo: replyOf(b.replyTo) });
      hub.broadcast({ t: "msg", m });
      send(res, 200, m);
    }],

    ["POST", /^\/media$/, async ({ req, res, url }) => {
      const p = url.searchParams, kind = p.get("kind");
      if (kind !== "image" && kind !== "voice") fail(400, "kind must be image or voice");
      const clientId = clientIdOf(p.get("clientId"));
      profileOf(p.get("profileId"));
      const replyTo = replyOf(p.get("replyTo"));
      const type = (req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
      if (!TYPES[kind].includes(type)) fail(415, `unsupported ${kind} type`);
      const meta = {};
      if (kind === "image") {
        meta.width = int(p.get("width")); meta.height = int(p.get("height"));
        if (!(meta.width > 0 && meta.height > 0)) fail(400, "width and height required");
      } else {
        meta.duration = Number(p.get("duration"));
        if (!(meta.duration > 0 && meta.duration <= 300)) fail(400, "voice notes are up to 5 minutes");
        try {
          const peaks = JSON.parse(req.headers["x-peaks"] || "[]");
          meta.peaks = Array.isArray(peaks) ? peaks.slice(0, 48).map((x) => Math.min(1, Math.max(0, Number(x) || 0))) : [];
        } catch { meta.peaks = []; }
      }
      const saved = await saveUpload(req, cfg.dataDir, LIMITS[kind]);
      if (saved.tooBig) fail(413, kind === "image" ? "images are up to 15 MB" : "voice notes are up to 10 MB");
      store.addMedia(saved.id, type, saved.size);
      const m = store.addMessage({ clientId, profileId: p.get("profileId"), kind, mediaId: saved.id, replyTo, ...meta });
      if (m.mediaId !== saved.id) { store.removeMedia(saved.id); removeFile(cfg.dataDir, saved.id); } // retried upload: keep the first
      else hub.broadcast({ t: "msg", m });
      send(res, 200, m);
    }],

    ["GET", /^\/media\/([^/]+)$/, ({ req, res, params }) => {
      const id = decodeURIComponent(params[0]);
      const media = MEDIA_ID.test(id) && store.getMedia(id);
      if (!media) fail(404, "not found");
      streamMedia(req, res, cfg.dataDir, media);
    }],

    ["DELETE", /^\/messages\/(\d+)$/, ({ res, url, params }) => {
      const id = Number(params[0]);
      if (!store.getMessage(id)) fail(404, "not found");
      const d = store.deleteMessage(id, url.searchParams.get("profileId"));
      if (!d) fail(403, "you can only delete your own messages");
      const { removedMediaId, ...m } = d;
      if (removedMediaId) { store.removeMedia(removedMediaId); removeFile(cfg.dataDir, removedMediaId); }
      hub.broadcast({ t: "update", m });
      send(res, 200, m);
    }],

    ["POST", /^\/messages\/(\d+)\/react$/, async ({ req, res, params }) => {
      const b = await readJson(req);
      profileOf(b.profileId);
      if (typeof b.emoji !== "string" || !b.emoji || [...b.emoji].length > 8) fail(400, "bad emoji");
      const m = store.toggleReaction(Number(params[0]), b.profileId, b.emoji);
      if (!m) fail(404, "not found");
      hub.broadcast({ t: "update", m });
      send(res, 200, m);
    }],
  ];
};
