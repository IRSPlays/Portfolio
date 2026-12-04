import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, lastModified: new Date(), changeFrequency: "weekly", priority: 1, images: [`${SITE_URL}/og.jpg`] },
    { url: `${SITE_URL}/connect`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/eae`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.8 },
  ];
}
