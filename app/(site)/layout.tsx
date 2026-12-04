import Shell from "@/components/Shell";

// The main portfolio: boot screen, smooth scroll, companion, nav.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return <Shell>{children}</Shell>;
}
