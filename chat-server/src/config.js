// Reads the server's settings from the environment (.env on the box).
export function loadConfig(env = process.env) {
  if (!env.CHAT_PASSWORD) throw new Error("CHAT_PASSWORD is not set (put it in chat-server/.env)");
  if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters (openssl rand -hex 32)");
  return {
    port: Number(env.PORT) || 8787,
    host: env.HOST || "127.0.0.1",
    password: env.CHAT_PASSWORD,
    secret: env.SESSION_SECRET,
    origins: (env.ALLOWED_ORIGIN || "https://hazcreates.dev").split(",").map((s) => s.trim()).filter(Boolean),
    cookieDomain: env.COOKIE_DOMAIN || undefined,
    dataDir: env.DATA_DIR || "./data",
  };
}
