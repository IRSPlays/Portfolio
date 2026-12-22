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
  // /letter and /dankydanky are private: tell every crawler to forget it, and never leak its URL in a Referer.
  async headers() {
    const h = [
      { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, nosnippet, noimageindex" },
      { key: "Referrer-Policy", value: "no-referrer" },
    ];
    // Site art keeps its file names when it changes, so cache for a day and refresh quietly in the background after that,
    // instead of re-checking every image on every visit.
    const art = [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }];
    return [
      { source: "/letter", headers: h }, { source: "/letter/:path*", headers: h },
      { source: "/dankydanky", headers: h }, { source: "/dankydanky/:path*", headers: h }, { source: "/dankydanky/a/:path*", headers: art },
      { source: "/art/:path*", headers: art }, { source: "/brand/:path*", headers: art }, { source: "/wallpaper/:dir(assets|previews|mockups)/:path*", headers: art },
    ];
  },
};
export default nextConfig;
