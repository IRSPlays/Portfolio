import type { Metadata } from "next";
import ConnectCard, { type GhStats } from "@/components/connect/ConnectCard";
import { getRepos } from "@/lib/github";
import "./connect.css";

export const revalidate = 86400;

export const metadata: Metadata = {
  title: { absolute: "Cypher · Connect" },
  description: "Cypher the fox (Haziq's fursona): VRChat, Instagram, TikTok, YouTube, GitHub, the ref sheet and the main site.",
  alternates: { canonical: "/connect" },
  openGraph: { url: "/connect", title: "Cypher · Connect", description: "Every place to find Cypher the fox." },
};

// A light link-in-bio page: no boot screen, no WebGL, opens instantly on a phone.
export default async function ConnectPage() {
  const repos = (await getRepos()).filter((r) => !r.fork);
  const counts: Record<string, number> = {};
  repos.forEach((r) => { if (r.language) counts[r.language] = (counts[r.language] ?? 0) + 1; });
  const gh: GhStats = {
    count: repos.length,
    langs: Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([name, n]) => ({ name, n })),
    latest: repos[0] ? { name: repos[0].name.replace(/[-_]/g, " "), date: repos[0].pushed } : null,
  };
  return (
    <main className="cn">
      <div className="cn__sky" aria-hidden />
      <ConnectCard gh={gh} />
      <footer className="cn__foot mono">
        <a href="/">haziq · cypherr</a>
        <span>failing with honour since 2022</span>
      </footer>
    </main>
  );
}
