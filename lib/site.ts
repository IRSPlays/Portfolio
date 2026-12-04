// The site's public address, used for canonical URLs, the sitemap and social cards.
// Set NEXT_PUBLIC_SITE_URL to your real domain; on Vercel the production domain is picked up automatically.
const fromVercel = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined;
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || fromVercel || "http://localhost:3000").replace(/\/$/, "");

export const SITE = {
  name: "Haziq Shah · Cypherr",
  title: "Haziq Shah — AI/IoT Engineer & Founder of Asirive",
  description:
    "Haziq Shah (IRSPlays) is a Singapore-based systems architect, AI/IoT engineer and founder of Asirive. Builder of Cortex, an assistive wearable for blind cane users, Aether, Cyph and more.",
};
