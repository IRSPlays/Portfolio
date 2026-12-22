import type { Metadata, Viewport } from "next";
import { Outfit } from "next/font/google";
import Walk from "@/components/danky/Walk";
import "./danky.css";

// Private: never linked, not in robots.txt or the sitemap, noindex here and in a header on every response (next.config.mjs).
const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit", display: "swap" });
export const metadata: Metadata = {
  title: { absolute: "For Danky" },
  description: null, keywords: null,
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  alternates: { canonical: null }, openGraph: null, twitter: null,
};
export const viewport: Viewport = { themeColor: "#071422", width: "device-width", initialScale: 1 };

export default function Page() {
  return <div className={outfit.variable}><Walk /></div>;
}
