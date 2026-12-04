// Hand-drawn 4-point sparkles like the ones in the wallpaper.
export function Sparkle({ style, className = "" }: { style?: React.CSSProperties; className?: string }) {
  return (
    <svg className={`sparkle ${className}`} viewBox="0 0 24 24" style={style} aria-hidden>
      <path d="M12 1 C13 8 16 11 23 12 C16 13 13 16 12 23 C11 16 8 13 1 12 C8 11 11 8 12 1Z" fill="currentColor" stroke="#0b1420" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}

const SPOTS = [
  [6, 18, 26, 0], [14, 62, 16, 1.2], [26, 30, 12, 0.4], [44, 12, 20, 2], [58, 70, 14, 0.8],
  [70, 22, 24, 1.6], [84, 48, 16, 0.2], [92, 14, 12, 2.4], [36, 84, 18, 1.1], [78, 80, 12, 2.8],
];

export default function Sparkles({ seed = 0 }: { seed?: number }) {
  return (
    <div className="sparkles" aria-hidden>
      {SPOTS.map(([x, y, s, d], i) => (
        <Sparkle key={i} style={{ left: `${(x + seed * 13) % 100}%`, top: `${y}%`, width: s, height: s, animationDelay: `${d + seed}s` }} />
      ))}
    </div>
  );
}
