import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

// Everything the chat stores: one SQLite file. Media files live next to it in media/.
export function openDb(dataDir) {
  mkdirSync(join(dataDir, "media"), { recursive: true });
  const db = new DatabaseSync(join(dataDir, "chat.db"));
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS profiles (id TEXT PRIMARY KEY, name TEXT NOT NULL, color TEXT NOT NULL, emoji TEXT NOT NULL, created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT, client_id TEXT UNIQUE NOT NULL, profile_id TEXT NOT NULL,
      created_at INTEGER NOT NULL, kind TEXT NOT NULL, text TEXT, media_id TEXT, width INTEGER, height INTEGER,
      duration REAL, peaks TEXT, reply_to INTEGER, deleted INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS reactions (message_id INTEGER NOT NULL, profile_id TEXT NOT NULL, emoji TEXT NOT NULL, PRIMARY KEY (message_id, profile_id, emoji));
    CREATE TABLE IF NOT EXISTS reads (profile_id TEXT PRIMARY KEY, up_to INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS media (id TEXT PRIMARY KEY, type TEXT NOT NULL, size INTEGER NOT NULL, created_at INTEGER NOT NULL);
  `);

  const q = {
    insProfile: db.prepare("INSERT INTO profiles (id, name, color, emoji, created_at) VALUES (?, ?, ?, ?, ?)"),
    profiles: db.prepare("SELECT id, name, color, emoji FROM profiles ORDER BY created_at"),
    profile: db.prepare("SELECT id, name, color, emoji FROM profiles WHERE id = ?"),
    insMsg: db.prepare(`INSERT INTO messages (client_id, profile_id, created_at, kind, text, media_id, width, height, duration, peaks, reply_to)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(client_id) DO NOTHING`),
    byClient: db.prepare("SELECT * FROM messages WHERE client_id = ?"),
    msg: db.prepare("SELECT * FROM messages WHERE id = ?"),
    latest: db.prepare("SELECT * FROM (SELECT * FROM messages ORDER BY id DESC LIMIT ?) ORDER BY id"),
    before: db.prepare("SELECT * FROM (SELECT * FROM messages WHERE id < ? ORDER BY id DESC LIMIT ?) ORDER BY id"),
    after: db.prepare("SELECT * FROM messages WHERE id > ? ORDER BY id LIMIT ?"),
    del: db.prepare("UPDATE messages SET deleted = 1, text = NULL, media_id = NULL, peaks = NULL WHERE id = ?"),
    reacts: db.prepare("SELECT profile_id, emoji FROM reactions WHERE message_id = ? ORDER BY rowid"),
    hasReact: db.prepare("SELECT 1 FROM reactions WHERE message_id = ? AND profile_id = ? AND emoji = ?"),
    addReact: db.prepare("INSERT INTO reactions (message_id, profile_id, emoji) VALUES (?, ?, ?)"),
    rmReact: db.prepare("DELETE FROM reactions WHERE message_id = ? AND profile_id = ? AND emoji = ?"),
    setRead: db.prepare("INSERT INTO reads (profile_id, up_to) VALUES (?, ?) ON CONFLICT(profile_id) DO UPDATE SET up_to = MAX(up_to, excluded.up_to)"),
    reads: db.prepare("SELECT profile_id, up_to FROM reads"),
    insMedia: db.prepare("INSERT INTO media (id, type, size, created_at) VALUES (?, ?, ?, ?)"),
    media: db.prepare("SELECT id, type, size FROM media WHERE id = ?"),
    rmMedia: db.prepare("DELETE FROM media WHERE id = ?"),
  };

  const toMessage = (r) => {
    const reactions = {};
    for (const x of q.reacts.all(r.id)) (reactions[x.emoji] ||= []).push(x.profile_id);
    return {
      id: r.id, clientId: r.client_id, profileId: r.profile_id, createdAt: r.created_at, kind: r.kind,
      text: r.text, mediaId: r.media_id, width: r.width, height: r.height, duration: r.duration,
      peaks: r.peaks ? JSON.parse(r.peaks) : null, replyTo: r.reply_to, deleted: !!r.deleted, reactions,
    };
  };
  const plain = (row) => (row ? { ...row } : null);

  return {
    db,
    createProfile({ name, color, emoji }) {
      const p = { id: randomUUID(), name, color, emoji };
      q.insProfile.run(p.id, name, color, emoji, Date.now());
      return p;
    },
    listProfiles: () => q.profiles.all().map(plain),
    getProfile: (id) => plain(q.profile.get(id)),
    addMessage(m) {
      q.insMsg.run(m.clientId, m.profileId, Date.now(), m.kind, m.text ?? null, m.mediaId ?? null, m.width ?? null, m.height ?? null,
        m.duration ?? null, m.peaks ? JSON.stringify(m.peaks) : null, m.replyTo ?? null);
      return toMessage(q.byClient.get(m.clientId));
    },
    getMessage(id) { const r = q.msg.get(id); return r ? toMessage(r) : null; },
    listMessages({ before, after, limit = 50 } = {}) {
      const rows = after != null ? q.after.all(after, limit) : before != null ? q.before.all(before, limit) : q.latest.all(limit);
      return rows.map(toMessage);
    },
    deleteMessage(id, profileId) {
      const r = q.msg.get(id);
      if (!r || r.profile_id !== profileId) return null;
      q.del.run(id);
      return { ...toMessage(q.msg.get(id)), removedMediaId: r.media_id };
    },
    toggleReaction(id, profileId, emoji) {
      if (!q.msg.get(id)) return null;
      if (q.hasReact.get(id, profileId, emoji)) q.rmReact.run(id, profileId, emoji); else q.addReact.run(id, profileId, emoji);
      return toMessage(q.msg.get(id));
    },
    setRead: (profileId, upTo) => { q.setRead.run(profileId, upTo); },
    getReads: () => Object.fromEntries(q.reads.all().map((r) => [r.profile_id, r.up_to])),
    addMedia: (id, type, size) => { q.insMedia.run(id, type, size, Date.now()); },
    getMedia: (id) => plain(q.media.get(id)),
    removeMedia: (id) => { q.rmMedia.run(id); },
  };
}
