// Small line glyphs drawn in the site's ink style (simplified, not official logos; GitHub uses the MIT Octicon mark).
type P = { size?: number };
const S = ({ size = 26, children }: P & { children: React.ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);

export const GitHubGlyph = ({ size = 26 }: P) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" aria-hidden>
    <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
  </svg>
);
export const InstagramGlyph = (p: P) => (
  <S {...p}><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.3" cy="6.7" r="0.9" fill="currentColor" stroke="none" /></S>
);
export const YouTubeGlyph = (p: P) => (
  <S {...p}><rect x="2.5" y="5.5" width="19" height="13" rx="4" /><path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor" /></S>
);
export const TikTokGlyph = (p: P) => (
  <S {...p}><path d="M14 3v11.2a3.8 3.8 0 1 1-3.4-3.78" /><path d="M14 3.2c.6 2.5 2.4 4 5 4.2" /></S>
);
export const HackerOneGlyph = (p: P) => (
  <S {...p}><path d="M7 3v18" /><path d="M7 12.5c1.6-1.9 7-2.4 7 1.6V21" /><path d="M16.5 3.5 19 3v6" /></S>
);
export const AsiriveGlyph = (p: P) => (
  <S {...p}><path d="M4.5 20.5 12 3.5l7.5 17" /><path d="M8.2 13.8h7.6" /><circle cx="12" cy="3.5" r="1.2" fill="currentColor" /></S>
);
export const MailGlyph = (p: P) => (
  <S {...p}><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m4 7 8 6 8-6" /></S>
);
export const VRChatGlyph = (p: P) => (
  <S {...p}><path d="M3 9.5C3 7.6 4.6 6 6.5 6h11C19.4 6 21 7.6 21 9.5V14c0 1.7-1.3 3-3 3h-2.2l-1.6-2.2a2.7 2.7 0 0 0-4.4 0L8.2 17H6c-1.7 0-3-1.3-3-3z" /><circle cx="8" cy="11.2" r="1.6" fill="currentColor" stroke="none" /><circle cx="16" cy="11.2" r="1.6" fill="currentColor" stroke="none" /></S>
);
export const PawGlyph = (p: P) => (
  <S {...p}><path d="M12 13.5c-3 0-5 2.6-5 4.6 0 1.5 1.2 2.4 2.6 2.4 1 0 1.6-.5 2.4-.5s1.4.5 2.4.5c1.4 0 2.6-.9 2.6-2.4 0-2-2-4.6-5-4.6z" fill="currentColor" stroke="none" /><ellipse cx="6" cy="10.2" rx="1.7" ry="2.2" fill="currentColor" stroke="none" /><ellipse cx="18" cy="10.2" rx="1.7" ry="2.2" fill="currentColor" stroke="none" /><ellipse cx="9.4" cy="6" rx="1.8" ry="2.3" fill="currentColor" stroke="none" /><ellipse cx="14.6" cy="6" rx="1.8" ry="2.3" fill="currentColor" stroke="none" /></S>
);
