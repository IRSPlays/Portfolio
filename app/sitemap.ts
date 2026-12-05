import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Bump a date when that page's content really changes: dates that move on every build get ignored by crawlers.
const UPDATED = { home: "2026-12-05", connect: "2026-12-05", eae: "2026-12-05" };

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, lastModified: UPDATED.home, changeFrequency: "weekly", priority: 1, images: [`${SITE_URL}/og.jpg`] },
    { url: `${SITE_URL}/connect`, lastModified: UPDATED.connect, changeFrequency: "monthly", priority: 0.7, images: [`${SITE_URL}/og-connect.jpg`] },
    { url: `${SITE_URL}/eae`, lastModified: UPDATED.eae, changeFrequency: "monthly", priority: 0.8 },
  ];
}
