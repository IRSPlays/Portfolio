import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: { unoptimized: true },
  // a lockfile in a parent folder can confuse root detection; pin it to this project
  turbopack: { root },
  outputFileTracingRoot: root,
  // PGlite (local letter storage) ships WASM; keep it out of the server bundle
  serverExternalPackages: ["@electric-sql/pglite"],
};
export default nextConfig;
