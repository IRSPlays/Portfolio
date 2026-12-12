import type { Metadata, Viewport } from "next";
import LetterApp from "@/components/letter/LetterApp";
import "./letter.css";

// Private: never linked, not in robots.txt or the sitemap (both are public and would point at it),
// noindex here and in an X-Robots-Tag header on every /letter response (next.config.mjs).
export const metadata: Metadata = {
  title: { absolute: "letter" },
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  alternates: { canonical: null },
  openGraph: null,
  twitter: null,
};
export const viewport: Viewport = { themeColor: "#0b1420", width: "device-width", initialScale: 1 };

export default function LetterPage() {
  return <LetterApp />;
}
