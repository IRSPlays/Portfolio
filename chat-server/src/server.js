import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { loadConfig } from "./config.js";
import { openDb } from "./db.js";
import { createApp } from "./http.js";
import { messageRoutes } from "./messages.js";
import { createHub } from "./hub.js";

if (existsSync(".env")) process.loadEnvFile(".env");
const cfg = loadConfig();
const store = openDb(cfg.dataDir);
const hub = createHub(cfg, store);
const server = createServer(createApp(cfg, store, hub, [messageRoutes]));
server.on("upgrade", hub.handleUpgrade);
server.requestTimeout = 10 * 60 * 1000; // slow uploads on mobile data
server.listen(cfg.port, cfg.host, () => console.log(`cypher chat listening on http://${cfg.host}:${cfg.port} for ${cfg.origins.join(", ")}`));

const stop = () => { hub.close(); server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 3000).unref(); };
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
