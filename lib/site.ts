// The site's public address, used for canonical URLs, the sitemap and social cards.
// NEXT_PUBLIC_SITE_URL overrides it (e.g. for a preview deploy).
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://hazcreates.dev").replace(/\/$/, "");

export const SITE = {
  name: "Haziq Shah · Cypherr",
  title: "Haziq Shah — AI/IoT Engineer & Founder of Asirive",
  description:
    "Haziq Shah (IRSPlays) is a Singapore-based systems architect, AI/IoT engineer and founder of Asirive. Builder of Cortex, an assistive wearable for blind cane users, Aether, Cyph and more.",
};
