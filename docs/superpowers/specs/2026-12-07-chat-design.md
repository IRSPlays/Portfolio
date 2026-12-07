# Private chat at hazcreates.dev/chat — design

## Why
A private place for Haziq and a friend to chat — text, photos and voice notes — living inside the portfolio,
hidden from the public, hosted on Haziq's own 24/7 server so the data stays his.

## Goals
- `/chat` on hazcreates.dev, unlocked only with the shared password.
- Text, images, voice notes, delivered live.
- A UI that feels as good as the rest of the site, on phone and desktop.
- More than one person: each person picks a name + avatar on first unlock.

## Non-goals
- Voice/video calls. End-to-end encryption. Group admin, search, push notifications to a closed phone.
- Public sign-up — there are no accounts beyond the shared password + a chosen profile.

## Anti-goals (failure even if it "works")
- The password readable in the page source or committed to the repo.
- Photos or voice notes reachable by anyone who has (or guesses) a URL.
- `/chat` showing up in Google or being linked from the site.

## Approaches considered
| | How | Trade-off |
|---|---|---|
| **A (picked)** | Page on Vercel, chat server on Haziq's box behind a playit Premium HTTPS tunnel at `chat-api.hazcreates.dev`, Caddy terminating TLS | Instant (WebSocket), uploads go straight to the box; needs the tunnel + one DNS record |
| B | Free playit, Vercel functions proxy to the box | No Premium needed, but polling, extra hop, Vercel upload limits |
| C | Supabase | No server to run, but data lives off-box — Haziq prefers self-hosting |

Haziq has playit Premium, no Docker.

## Architecture
```
browser ──https──▶ hazcreates.dev/chat            (Next.js page on Vercel: UI only)
   │
   └─https + wss──▶ chat-api.hazcreates.dev        (DNS CNAME → playit Premium tunnel)
                     └▶ Caddy (TLS) ─▶ chat-server (Node, port 8787)
                                          ├ SQLite  data/chat.db   (node:sqlite, no native build)
                                          └ files   data/media/
```
- **`chat-server/`** in this repo: plain Node (≥ 22.13) ESM, one dependency (`ws`). Runs on Linux;
  kept alive by a systemd unit (server is Linux). Config via `.env`: `CHAT_PASSWORD`, `SESSION_SECRET`, `ALLOWED_ORIGIN`.
- **`app/chat/`**: client UI. `noindex`, disallowed in robots.txt, absent from the sitemap, never linked.
  The page reads the API base from `NEXT_PUBLIC_CHAT_API`.

## Security
- Password checked only on the server (constant-time compare), rate-limited per IP (5 tries / 10 min).
  The repo and the page never contain it; it lives in the server's `.env`.
- Unlock issues a signed session cookie: `HttpOnly; Secure; SameSite=Lax; Domain=.hazcreates.dev`, 30 days.
  hazcreates.dev and chat-api.hazcreates.dev are the same site, so it rides along on fetch and WebSocket.
- CORS + WebSocket origin check: only `https://hazcreates.dev` (and localhost in dev).
- Media served only through the API with the cookie; files named by random id; no directory listing.
- Upload limits: images ≤ 15 MB (re-encoded client-side to ≤ 2048 px WebP first), voice ≤ 10 MB / 5 min.
- Changing the password in `.env` + `SESSION_SECRET` logs everyone out.

## Features
- **Unlock screen** — password field in the site's dusk-sky style; wrong password shakes.
- **Profile** — first unlock on a device: pick or create "who are you" (name + avatar colour/emoji).
- **Messages** — text (links clickable), images (tap for full-screen viewer), voice notes.
- **Voice notes** — hold (or tap-to-lock) the mic, live waveform while recording, slide to cancel;
  playback with waveform scrubber + 1×/1.5×/2×. MediaRecorder: Opus/WebM, or AAC/MP4 on Safari — both accepted.
- **Live** — WebSocket push for new messages, typing indicator, online dot, read receipts ("seen").
- **Replies** (swipe/right-click → reply, quoted preview), **reactions** (a small emoji set), **delete own message**.
- **History** — newest 50 on load, more as you scroll up; day separators; grouped bubbles.
- **Reliability** — optimistic send with a pending tick, retry on failure, auto-reconnect and catch-up after sleep.
- **Attention** — tab title badge + sound when a message arrives while the tab is in the background.
- Drag-and-drop or paste an image to send.

## Look
Same world as the site and wallpaper: dusk gradient sky with stars, mint accent, paper-card bubbles with soft
sticker shadows, the Cypher mark in the header. Mobile-first single column; desktop gets a centred chat
with breathing room. Respects reduced-motion.

## Setup Haziq does (I'll write exact steps in `chat-server/README.md`)
1. Install Node 22+ and Caddy on the server; `npm install` in `chat-server/`; fill `.env`.
2. playit Premium: create an HTTPS tunnel to the local Caddy port, add custom domain `chat-api.hazcreates.dev`.
3. Vercel DNS: CNAME `chat-api` → the playit target. Vercel project env: `NEXT_PUBLIC_CHAT_API=https://chat-api.hazcreates.dev`.
4. `systemctl enable --now cypher-chat`; backups = copy `data/`.

## Left to the builder
Exact component structure, reaction set, animation details, the wire protocol shape.
