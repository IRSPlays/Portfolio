import type { Metadata } from "next";
import Eae from "@/components/eae/Eae";
import { getRepos } from "@/lib/github";
import "./eae.css";

export const metadata: Metadata = {
  title: { absolute: "Haziq Shah · EAE Portfolio" },
  description:
    "Early Admissions Exercise portfolio of Haziq Shah: a builder who listens first. Cortex case study, exhibits, evidence of aptitude, record and reflection.",
  alternates: { canonical: "/eae" },
  openGraph: { url: "/eae", title: "Haziq Shah · EAE Portfolio", description: "A builder who listens first. Evidence of aptitude and interest for polytechnic admission.", images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "Haziq Shah, AI/IoT engineer and founder of Asirive" }] },
};

// The EAE version: an engineering drawing set on paper. Own light shell (smooth scroll + GSAP), no boot screen.
export const revalidate = 86400;

export default async function EaePage() {
  const repos = (await getRepos()).filter((r) => !r.fork);
  const counts: Record<string, number> = {};
  repos.forEach((r) => { if (r.language) counts[r.language] = (counts[r.language] ?? 0) + 1; });
  const gh = { count: repos.length, langs: Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, n]) => ({ name, n })) };
  return <Eae gh={gh} />;
}
