import type { Metadata } from "next";
import ConnectCard, { type GhStats } from "@/components/connect/ConnectCard";
import ConnectShell from "@/components/connect/ConnectShell";
import { getRepos } from "@/lib/github";
import "./connect.css";

export const revalidate = 86400;

export const metadata: Metadata = {
  title: { absolute: "Cypher · Connect" },
  description: "Cypher the fox (Haziq's fursona): VRChat, Instagram, TikTok, YouTube, GitHub, the ref sheet and the main site.",
  alternates: { canonical: "/connect" },
  openGraph: { url: "/connect", title: "Cypher · Connect", description: "Every place to find Cypher the fox.", images: [{ url: "/og-connect.jpg", width: 1200, height: 630, alt: "Cypher the fox, Haziq's fursona, giving a thumbs up: nice to meet you" }] },
  twitter: { card: "summary_large_image", title: "Cypher · Connect", description: "Every place to find Cypher the fox.", images: ["/og-connect.jpg"] },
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
    <ConnectShell>
      <ConnectCard gh={gh} />
    </ConnectShell>
  );
}
