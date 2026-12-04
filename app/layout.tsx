import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Instrument_Serif, JetBrains_Mono, Gochi_Hand } from "next/font/google";
import "./base.css";
import "./sections.css";
import "./cyph.css";
import Shell from "@/components/Shell";
import { SITE, SITE_URL } from "@/lib/site";

const display = Bricolage_Grotesque({ subsets: ["latin"], axes: ["wdth", "opsz"], variable: "--font-display", display: "swap" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-serif", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });
const hand = Gochi_Hand({ subsets: ["latin"], weight: "400", variable: "--font-hand", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE.title, template: "%s · Haziq Shah" },
  description: SITE.description,
  applicationName: SITE.name,
  authors: [{ name: "Haziq Shah", url: "https://github.com/IRSPlays" }],
  creator: "Haziq Shah",
  keywords: [
    "Haziq Shah", "IRSPlays", "Asirive", "Asirive Cortex", "assistive technology", "wearable for the blind",
    "edge AI", "AI/IoT engineer", "systems architect", "Raspberry Pi", "Hailo-8L", "Singapore", "Cypher", "Cyph", "portfolio",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "profile", url: "/", siteName: SITE.name, locale: "en_SG",
    title: SITE.title, description: SITE.description,
    firstName: "Haziq", lastName: "Shah", username: "IRSPlays",
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "Haziq Shah, AI/IoT engineer and founder of Asirive, with his fursona Cypher" }],
  },
  twitter: { card: "summary_large_image", title: SITE.title, description: SITE.description, images: ["/og.jpg"] },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  category: "technology",
};

// Structured data so Google understands who this is and how the pieces connect.
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Person", "@id": `${SITE_URL}/#haziq`, name: "Haziq Shah", alternateName: ["IRSPlays", "Cypherr"],
      url: SITE_URL, image: `${SITE_URL}/og.jpg`,
      jobTitle: "Systems Architect & AI/IoT Engineer", description: SITE.description,
      worksFor: { "@id": "https://www.asirive.com/#org" },
      address: { "@type": "PostalAddress", addressCountry: "SG" },
      knowsAbout: ["Edge AI", "Assistive technology", "Embedded systems", "Computer vision", "Raspberry Pi", "Language models", "IoT"],
      award: "Tan Kah Kee Young Inventors' Award 2026, Merit (Student Category), Cortex V3",
      sameAs: [
        "https://github.com/IRSPlays", "https://www.asirive.com", "https://www.instagram.com/asircypher/",
        "https://www.youtube.com/@AsirCypher", "https://www.tiktok.com/@asircypher", "https://hackerone.com/irsplays",
      ],
    },
    { "@type": "Organization", "@id": "https://www.asirive.com/#org", name: "Asirive", url: "https://www.asirive.com", founder: { "@id": `${SITE_URL}/#haziq` } },
    { "@type": "WebSite", "@id": `${SITE_URL}/#site`, url: SITE_URL, name: SITE.name, inLanguage: "en", publisher: { "@id": `${SITE_URL}/#haziq` } },
    { "@type": "ProfilePage", "@id": `${SITE_URL}/#page`, url: SITE_URL, name: SITE.title, mainEntity: { "@id": `${SITE_URL}/#haziq` }, isPartOf: { "@id": `${SITE_URL}/#site` } },
  ],
};

export const viewport: Viewport = { themeColor: "#0b1420" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${serif.variable} ${mono.variable} ${hand.variable}`}>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
