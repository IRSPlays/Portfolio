// Single source of truth for the site's content.
// Add a project = add one entry. Everything (workbench, belt, lineage, archive) reads from here.

export type Mood =
  | "base" | "happy" | "excited" | "smirk" | "locked-in" | "wise" | "panic" | "cooked"
  | "exhausted" | "failing-with-honor" | "puzzled" | "thankful" | "uneasy" | "angry";

export const MOODS: { id: Mood; label: string; line: string }[] = [
  { id: "base", label: "Base", line: "Systems nominal. Tail: also nominal." },
  { id: "happy", label: "Happy", line: "It compiled first try. Suspicious, but happy." },
  { id: "excited", label: "Excited", line: "NEW HARDWARE ARRIVED" },
  { id: "smirk", label: "Confident Smirk", line: "Told you the fix was one line." },
  { id: "locked-in", label: "Locked In", line: "Do not disturb. Training run in progress." },
  { id: "wise", label: "Wise Man", line: "Measure first. Assume never." },
  { id: "panic", label: "Panic", line: "WHY IS THE SERIAL PORT SCREAMING" },
  { id: "cooked", label: "Cooked", line: "3am. ROCm. Windows. Need I say more." },
  { id: "exhausted", label: "Exhausted", line: "Pain first. Rest… later. zzz" },
  { id: "failing-with-honor", label: "Failing with Honour", line: "Not a failure. A renovation." },
  { id: "puzzled", label: "Puzzled", line: "It works and I don't know why." },
  { id: "thankful", label: "Thankful", line: "Thanks for walking with us." },
  { id: "uneasy", label: "Uneasy", line: "The demo is in 10 minutes." },
  { id: "angry", label: "Angry", line: "Who pushed to main." },
];

export type Status = "SHIPPED" | "LIVE" | "IN DEV" | "FIELD TESTED" | "R&D" | "AWARD" | "RETIRED";
export type Kind = "ai" | "hardware" | "web" | "game" | "mobile" | "tool";

export type Project = {
  slug: string;
  name: string;
  tagline: string;
  blurb: string;
  year: string;
  status: Status[];
  kind: Kind[];
  stack: string[];
  repo?: string;
  live?: string;
  image?: string;
  stats?: { k: string; v: string }[];
  tier: 1 | 2;
  hue?: string; // accent for its card
};

export const PROJECTS: Project[] = [
  {
    slug: "cortex",
    name: "Asirive Cortex",
    tagline: "Spoken navigation, built around the white cane, not against it.",
    blurb:
      "Smart glasses and a hip-worn computer for blind and low-vision cane users in Singapore, used with the white cane, not instead of it. V4 thinks on the device with our own inference engine, Cortex-EmbD, starts speaking about 0.6 s after you stop, and works offline with a full Singapore map. Co-designed across a year of field sessions with SAVH; V3 won a Merit at the Tan Kah Kee Young Inventors' Award.",
    year: "2025—now",
    status: ["FIELD TESTED", "AWARD", "IN DEV"],
    kind: ["hardware", "ai"],
    stack: ["Raspberry Pi 5", "Hailo-8L", "YOLO", "Python", "OpenCV", "Gemini API", "CAD"],
    repo: "https://github.com/Asirive/Asirive-Cortex",
    live: "https://www.asirive.com/cortex",
    image: "/art/real/cortex-standalone.webp",
    stats: [
      { k: "FIRST SOUND", v: "~0.6 s" },
      { k: "V4 BUILD COST", v: "USD 400–500" },
      { k: "SAVH SESSIONS", v: "1 YEAR" },
    ],
    tier: 1,
    hue: "#7CF2B0",
  },
  {
    slug: "cyph",
    name: "Cyph",
    tagline: "The furry co-engineer with a body.",
    blurb:
      "A pixel-art AI companion on desktop and Android that plans the day, remembers, talks, and moves a real 6-joint arm. Python core on a 24/7 home server, Tauri 2 + React apps, pinned TLS, Telegram, long-term memory, “Hey Cyph” voice.",
    year: "2026",
    status: ["SHIPPED", "IN DEV"],
    kind: ["ai", "hardware", "mobile"],
    stack: ["Python", "Rust", "Tauri", "React", "TypeScript", "Kotlin", "Gemini API", "SQLite", "FastAPI"],
    repo: "https://github.com/IRSPlays/Cyph",
    image: "/art/desktop-home.webp",
    tier: 1,
    hue: "#1FA8E8",
  },
  {
    slug: "aether",
    name: "Asirive Aether",
    tagline: "Small by design, not small by compromise.",
    blurb:
      "An in-house edge language model, ≈187M parameters, trained from scratch on one consumer AMD RX 7600 with ROCm/HIP on Windows 11. Custom architecture mixing PolyMamba2 and CC-FSA. Zero cloud GPUs.",
    year: "2026",
    status: ["R&D"],
    kind: ["ai"],
    stack: ["PyTorch", "ROCm", "Python"],
    repo: "https://github.com/Asirive/Aether",
    stats: [
      { k: "PARAMS", v: "187M" },
      { k: "GPUS", v: "1 × RX 7600" },
      { k: "CLOUD", v: "0" },
    ],
    tier: 1,
    hue: "#9BA7E6",
  },
  {
    slug: "copartner",
    name: "Asirive Copartner",
    tagline: "Ambient AI that removes execution friction.",
    blurb:
      "An OS-level ambient AI harness for creative professionals: software with presence that works silently until summoned. Entered into Build with Gemini XPRIZE 2026.",
    year: "2026",
    status: ["R&D"],
    kind: ["ai", "tool"],
    stack: ["Python", "Gemini API", "MCP"],
    repo: "https://github.com/Asirive/Copartner",
    tier: 1,
    hue: "#FFD66B",
  },
  {
    slug: "nrpc",
    name: "NRPC Competition Platform",
    tagline: "Run a national robotics tournament without a spreadsheet.",
    blurb: "A complete competition management system for robotics tournaments, built for NRPC 2026, with strict scoring.",
    year: "2026",
    status: ["SHIPPED"],
    kind: ["web"],
    stack: ["TypeScript"],
    repo: "https://github.com/IRSPlays/Competition-Management-Platform",
    tier: 2,
    hue: "#7CF2B0",
  },
  {
    slug: "swag-fcs",
    name: "SWAG Day FCS",
    tagline: "A full custom stage AV system.",
    blurb: "A full custom stage AV system, built for SWAG Day.",
    year: "2026",
    status: ["SHIPPED"],
    kind: ["web", "tool"],
    stack: ["TypeScript"],
    repo: "https://github.com/IRSPlays/SWAG-Day-FCS",
    image: "/art/real/swag-card.webp",
    tier: 2,
    hue: "#F28C9B",
  },
  {
    slug: "echo",
    name: "Project Echo",
    tagline: "Decentralised, AI-driven operations triage.",
    blurb: "Built to replace legacy school feedback pipelines. Zero identity tracking, automated root-cause analysis.",
    year: "2026",
    status: ["LIVE"],
    kind: ["web", "ai"],
    stack: ["TypeScript"],
    repo: "https://github.com/IRSPlays/Project-Echo",
    live: "https://project-echo-beta.vercel.app",
    image: "/art/real/echo.webp",
    tier: 2,
    hue: "#9BA7E6",
  },
  {
    slug: "gemini-cortex",
    name: "Gemini Cortex",
    tagline: "An agentic wearable that learns, explains and detects.",
    blurb: "A friendly agentic wearable powered by Gemini 3 Flash on a Raspberry Pi 5. The bridge between Cortex V2 and V3.",
    year: "2026",
    status: ["SHIPPED"],
    kind: ["hardware", "ai"],
    stack: ["Python", "Raspberry Pi 5", "Gemini API"],
    repo: "https://github.com/IRSPlays/Gemini-Cortex",
    tier: 2,
    hue: "#7CF2B0",
  },
  {
    slug: "vectorm",
    name: "VectorM",
    tagline: "Bare-metal firmware for Cyph's body.",
    blurb: "Bare-metal C firmware for a 6-DOF arm on an STM32F103C8T6. No HAL, no RTOS. CRC-16/CCITT serial protocol and a Python ArmClient. It is Cyph's body; this is the Arm page in Cyph's app.",
    year: "2026",
    status: ["SHIPPED"],
    kind: ["hardware"],
    stack: ["Embedded C", "STM32", "UART", "Python"],
    repo: "https://github.com/IRSPlays/VectorM",
    image: "/art/desktop-arm.webp",
    tier: 2,
    hue: "#1FA8E8",
  },
  {
    slug: "kopitalk",
    name: "KopiTalk",
    tagline: "A family board game with an AI at the table.",
    blurb: "A family board-game ecosystem with AI conversation analysis and computer vision for board-state detection. 3D-printed Singapore landmarks as pieces; pitched with a custom Three.js deck instead of PowerPoint.",
    year: "2026",
    status: ["LIVE"],
    kind: ["web", "ai", "game"],
    stack: ["TypeScript", "React", "Three.js"],
    repo: "https://github.com/IRSPlays/KopiTalk-FamilyBoardGame-Ecosystem",
    live: "https://kopitalk-slides.vercel.app",
    image: "/art/real/kopitalk-proto5.webp",
    tier: 2,
    hue: "#FFD66B",
  },
  {
    slug: "sg60-lens",
    name: "SG60 Heritage Lens",
    tagline: "Singapore's heritage, through your camera.",
    blurb: "A SwiftUI iOS app that uses a Core ML model to recognise landmarks and tell their stories.",
    year: "2025",
    status: ["SHIPPED"],
    kind: ["mobile", "ai"],
    stack: ["SwiftUI", "Core ML"],
    repo: "https://github.com/IRSPlays/SG60-Heritage-Lens-The-Swifties",
    tier: 2,
    hue: "#F28C9B",
  },
  {
    slug: "sidekick",
    name: "SideKick",
    tagline: "A study platform.",
    blurb: "SideKick: a study platform with AI-driven note taking.",
    year: "2025",
    status: ["SHIPPED"],
    kind: ["web", "ai"],
    stack: ["TypeScript"],
    repo: "https://github.com/IRSPlays/SideKick",
    tier: 2,
    hue: "#7CF2B0",
  },
  {
    slug: "webos",
    name: "Web OS Portfolio",
    tagline: "macOS and Windows 11, in a browser tab.",
    blurb: "The previous portfolio: a full desktop OS metaphor on the web, with windows, dock and apps.",
    year: "2026",
    status: ["LIVE"],
    kind: ["web"],
    stack: ["TypeScript", "Next.js", "React"],
    repo: "https://github.com/IRSPlays/Portfolio",
    live: "https://portfolio-steel-omega-63.vercel.app",
    image: "/art/real/webos.webp",
    tier: 2,
    hue: "#9BA7E6",
  },
  {
    slug: "webblox",
    name: "WebBlox",
    tagline: "Make and play blocky games, all in the browser.",
    blurb: "A Roblox-style game creation and play environment that runs entirely in the browser.",
    year: "2026",
    status: ["SHIPPED"],
    kind: ["game", "web"],
    stack: ["TypeScript"],
    repo: "https://github.com/IRSPlays/WebBlox",
    image: "/art/real/webblox-hub.webp",
    tier: 2,
    hue: "#1FA8E8",
  },
  {
    slug: "fnafcam",
    name: "FnafCam",
    tagline: "A night-shift horror game, in Next.js.",
    blurb: "A full survival-horror game inspired by Five Nights at Freddy's, built with Next.js.",
    year: "2025",
    status: ["SHIPPED"],
    kind: ["game", "web"],
    stack: ["Next.js"],
    repo: "https://github.com/IRSPlays/FnafCam",
    tier: 2,
    hue: "#F28C9B",
  },
];

export const flagships = PROJECTS.filter((p) => p.tier === 1);
export const featured = PROJECTS.filter((p) => p.tier === 2);

// how the work grew. drawn as a lineage map
export const LINEAGE: { from: string; to: string; label: string }[] = [
  { from: "SNAP-C1", to: "Aether", label: "self-improving agents → edge LLM" },
  { from: "Cortex V1", to: "Cortex V2", label: "rebuilt around the cane" },
  { from: "Cortex V2", to: "Cortex V3", label: "field-ready, TKKYIA" },
  { from: "Gemini Cortex", to: "Cortex V3", label: "agentic experiments" },
  { from: "Cortex V3", to: "Cortex V4", label: "in progress" },
  { from: "Tron", to: "Cyph", label: "desktop assistant → co-engineer" },
  { from: "Cyph TUI", to: "Cyph", label: "terminal pet → body" },
  { from: "VectorM", to: "Cyph", label: "the arm" },
  { from: "Note-Taker", to: "SideKick", label: "notes, but smart" },
  { from: "SideKick", to: "Cyph", label: "study tools → Cyph's Study page" },
  { from: "Aether", to: "Copartner", label: "ambient" },
];

export const CORTEX_VERSIONS = [
  { v: "V1", hw: "first build · ESP32-CAM", note: "Spatial 3D audio everywhere, one camera, an alert for every obstacle. Failed the test: too noisy, too distracting.", status: "RETIRED" },
  { v: "V2", hw: "rebuilt around the cane", note: "One clear voice, cane-aware alerts, dual camera + ToF laser depth. SAVH: “finally, something we can live with.”", status: "RETIRED" },
  { v: "V3", hw: "field-ready · Pi 5 + Hailo-8L", note: "Indoor/outdoor auto-switching, live bus navigation end to end, lighter and open-ear. Won TKKYIA 2026 Merit.", status: "AWARD" },
  { v: "V4", hw: "on-device brain · alpha", note: "Rebuilt from scratch: our own engine runs the AI on the box, first sound in ~0.6 s, offline Singapore map, safety on its own core.", status: "IN DEV" },
];

export const GRAVEYARD = [
  { name: "SNAP-C1", years: "2026 — 2026", epitaph: "Tried to write code that improves itself. Taught its successor how to think small.", became: "Aether" },
  { name: "Cortex V1", years: "2025 — 2025", epitaph: "Spatial audio everywhere, an alert for every obstacle. SAVH said: too noisy, too distracting. They were right.", became: "Cortex V3" },
  { name: "Tron", years: "2025 — 2025", epitaph: "A C# assistant with the keys to the whole computer. Some keys shouldn't be handed out.", became: "Cyph" },
  { name: "Cyph TUI", years: "2026 — 2026", epitaph: "A terminal pet for a robot arm. Grew a face, a phone and opinions.", became: "Cyph" },
  { name: "Note-Taker", years: "2025 — 2025", epitaph: "It took notes. That was the whole problem.", became: "SideKick" },
  { name: "Project-Cortex-V2-App", years: "2026 — 2026", epitaph: "The phone was the bottleneck. So we removed the phone.", became: "Cortex V3" },
];

export const MILESTONES = [
  { date: "2025", title: "First Cortex prototype", body: "ESP32-CAM, a battery pack and a lot of optimism." },
  { date: "2025 — 26", title: "A year with SAVH", body: "Field sessions with the Singapore Association for the Visually Handicapped. Every version changed because of them." },
  { date: "2026", title: "NRPC 2026 platform", body: "Built and ran the scoring backbone for a national robotics competition." },
  { date: "2026", title: "TKKYIA 2026 · Merit Award", body: "Tan Kah Kee Young Inventors' Award, Student Category: Cortex V3, team of three from Admiralty Secondary, leading systems." },
  { date: "2026", title: "Build with Gemini XPRIZE", body: "Entered Asirive Copartner." },
  { date: "ongoing", title: "HackerOne researcher", body: "Breaking things responsibly, on purpose." },
  { date: "now", title: "Aether + Cortex V4", body: "Training a language model on one consumer GPU, while shrinking a wearable." },
];

// the "utility belt". each chip lights up the projects that used it
export const STACK: { group: string; items: string[] }[] = [
  { group: "AI / ML", items: ["PyTorch", "ROCm", "OpenCV", "Gemini API", "YOLO", "MCP", "Core ML"] },
  { group: "HARDWARE", items: ["Raspberry Pi 5", "Hailo-8L", "STM32", "ESP32", "CAD", "UART"] },
  { group: "SYSTEMS", items: ["Python", "Embedded C", "Rust", "Kotlin", "FastAPI", "SQLite"] },
  { group: "WEB / APP", items: ["TypeScript", "Next.js", "React", "Three.js", "Tauri", "SwiftUI", "Supabase", "WebRTC", "Web Audio"] },
];

export const LINKS = [
  { label: "Email", handle: "haziq@asirive.com", href: "mailto:haziq@asirive.com" },
  { label: "GitHub", handle: "@IRSPlays", href: "https://github.com/IRSPlays" },
  { label: "Asirive", handle: "asirive.com", href: "https://www.asirive.com" },
  { label: "Instagram", handle: "@asircypher", href: "https://www.instagram.com/asircypher/" },
  { label: "YouTube", handle: "@AsirCypher", href: "https://www.youtube.com/@AsirCypher" },
  { label: "TikTok", handle: "@asircypher", href: "https://www.tiktok.com/@asircypher" },
  { label: "VRChat", handle: "AsirCypher", href: "https://vrchat.com/home/search/AsirCypher" },
  { label: "HackerOne", handle: "irsplays", href: "https://hackerone.com/irsplays" },
];

// Cyph status table, straight from the README's "Honest status"
export const CYPH_STATUS: { area: string; state: "ok" | "partial" | "no"; note: string }[] = [
  { area: "Core server · planner · memory · Telegram · sync", state: "ok", note: "Working, used daily." },
  { area: "Desktop app: Home, Calendar, Memory, Study, Arm, Settings", state: "ok", note: "Working. Study not yet run on the real Gemini API." },
  { area: "Phone app: Chat, Plan, More", state: "ok", note: "Working on a Xiaomi 13T (HyperOS 3)." },
  { area: "Widgets + notifications", state: "partial", note: "Working; several designed variants not built." },
  { area: "Replies when the app is closed", state: "partial", note: "Foreground service. HyperOS may kill it." },
  { area: "Arm", state: "ok", note: "Works on the real arm. No footage yet." },
  { area: "Push (FCM) · phone voice · QR pairing", state: "no", note: "Not built." },
];
