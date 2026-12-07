import type { Metadata, Viewport } from "next";
import ChatApp from "@/components/chat/ChatApp";
import "./chat.css";

// Private: not linked anywhere, not in the sitemap, disallowed in robots.txt, and noindex here.
export const metadata: Metadata = {
  title: { absolute: "chat" },
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  openGraph: null,
  twitter: null,
};
export const viewport: Viewport = { themeColor: "#0b1420", width: "device-width", initialScale: 1, interactiveWidget: "resizes-content" };

export default function ChatPage() {
  return <ChatApp />;
}
