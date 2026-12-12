# /letter — letters to my future self

## Intent

A private space on hazcreates.dev where Haziq writes letters to his future self, seals each one with a reveal date, and can't read it again until that date comes. It should feel like the rest of the site (the dusk WebGL sky, Bricolage / Instrument Serif / Gochi Hand, mint accents) but also feel *real*: paper, ink, tape, wax, an envelope. The point is the moment of opening it years later, so the experience has to earn that moment: beautiful, cinematic, unhurried.

Only Haziq uses it. It holds many letters over many years.

## Goals

- `/letter` behind a password Haziq sets later (Vercel env var, never in git).
- **Never indexed by Google** (see "Staying out of search").
- Write letters of any length, with photos placed among the text, captions in handwriting.
- Drafts autosave; a letter can be worked on over days before sealing.
- **Sign & seal** step: choose the reveal date (or an "open when…" condition), sign, press the wax seal; the letter folds into an envelope and joins the shelf.
- **"Open when…" letters** for moments that have no date (see below).
- **Download backup:** one button that downloads every letter and photo, still encrypted, as a single file Haziq can keep anywhere.
- **Real time lock:** once sealed, the server will not return the letter's body or photos before the reveal date, to anyone, password or not. Sealed content is encrypted at rest.
- A shelf of all letters: drafts, sealed (with live countdown), ready to open, opened.
- Opening day: a cinematic unsealing (sky shifts, seal cracks, paper unfolds, text and photos arrive line by line). Afterwards it reads as a normal letter.
- After opening, Haziq can add dated postscripts underneath (the original never changes).
- Works on phone and desktop. Respects reduced motion.

## Non-goals (v1)

- Sharing letters with anyone else; multiple users.
- Email or push reminders on reveal day (possible later).
- Automatic off-site backups (the manual download covers v1).
- Editing or unsealing a letter early from the UI.
- Audio / video attachments.
- Exporting to PDF.

## Anti-goals

- Any letter content, title list, or the page's existence showing up in search, link previews, or `robots.txt`.
- Being able to peek early "just this once" through the app. If it can be peeked, it isn't a capsule.
- Losing a letter. A capsule that disappears in year 3 is worse than none: storage must be durable, and saving must be visibly reliable.
- Looking like a generic notes app or a blog editor.

## Approaches considered

- **A. Vercel (picked by Haziq).** Next.js route handlers on the existing Vercel project; letters in Postgres (Neon, added from the Vercel Marketplace); photos in Vercel Blob; secrets in Vercel env vars. Durable, managed, free tiers are plenty, no dependency on home hardware.
- **B. The 24/7 Linux server** next to the chat server. Own hardware, but letters live only as long as that box and its backups.
- Ruled out: storing letters in the repo (public, and no time lock possible).

## Design

### Staying out of search

Defence in depth, all of it:

- `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet, noimageindex` header on `/letter` and everything under it (page and API), set in `next.config` headers.
- `<meta name="robots" content="noindex, nofollow, nocache">` via page metadata; `openGraph` / `twitter` null; no title beyond "Letter".
- `Referrer-Policy: no-referrer` on `/letter/*` so the URL doesn't leak through outgoing links.
- **Not** listed in `robots.txt`: robots.txt is public (it would advertise the path) and a Disallow stops Google fetching the page to see the noindex header. Not in the sitemap. Never linked from anywhere on the site.
- The page HTML before sign-in is only the gate: no letter content or titles exist in it. All content comes from authenticated API calls with `Cache-Control: private, no-store`.

### Access

- Env: `LETTER_PASSWORD`, `LETTER_SESSION_SECRET`.
- Password check: constant-time compare (same approach as the chat server's `checkPassword`).
- Session: HMAC-signed cookie `letter_sid` — HttpOnly, Secure, SameSite=Strict, `Path=/letter`, 30 days, expiry enforced server-side from the signed issue time.
- Rate limit: 5 wrong tries per 15 minutes per IP, counted in the database (serverless functions share no memory).
- Sign out button clears the cookie.

### Time lock and encryption

- Env: `LETTER_KEY` (32 random bytes, base64). AES-256-GCM.
- On seal, the server encrypts the body (and photo captions) with `LETTER_KEY` and stores ciphertext only. Photos are encrypted before they go to Blob, stored under random names, and served only through an authenticated route that decrypts them.
- Every read of a sealed letter's body or photos checks `now >= reveal_at` **on the server's clock**. For an "open when…" letter, `reveal_at` is empty until a break is requested (below). Before that it returns metadata only (title, written date, sealed date, reveal date, word count, photo count).
- Drafts are also encrypted at rest; they are readable/editable freely by the signed-in owner.
- Sealing is one-way. No API exists to edit, unseal or move the reveal date earlier. (Haziq, with database access, could still do anything; that's acceptable and stated plainly.)
- Losing `LETTER_KEY` loses every letter: the setup steps tell Haziq to keep a copy somewhere safe (password manager).

### "Open when…" letters (decided with Haziq)

For moments that can't be dated ("open when you get married", "open on a bad day"):

- At sealing, instead of a date Haziq writes the condition; it's printed on the envelope and stored in plain text like the title.
- To open: hold the seal to break it, then type the condition text to confirm (case- and whitespace-insensitive match).
- The server records `break_requested_at` and sets `reveal_at = break_requested_at + 24 hours`. Until then it behaves like any sealed letter. Haziq can cancel during the wait (clears both fields).
- Shelf shows "opens when you get married"; while waiting, "unlocks tomorrow, 9:41 pm" with a countdown.

### Time zone (decided with Haziq)

A dated letter opens at local midnight of the chosen date **in the time zone of the device used to seal it**. The client sends the computed instant plus the IANA zone name; both are stored, and the seal screen shows the zone ("opens 12 Dec 2031, 00:00 Singapore time").

### Backup

`GET /letter/api/backup` (signed in) streams one JSON file: all letter rows (ciphertext as base64, metadata in plain text) and every photo's encrypted bytes (base64). Nothing is decrypted, so the file is safe to store anywhere; restoring needs `LETTER_KEY`. A restore script is left to a later version, but the format is documented in the code.

### Data

Postgres tables (builder may adjust names):

- `letters` — id (uuid), title (plain text; shown on the shelf even while sealed), status (`draft` | `sealed`), body_enc, created_at, updated_at, sealed_at, reveal_at, reveal_tz, open_when (condition text, nullable), break_requested_at, opened_at (first time it was opened), signature (name as signed), meta (word count, photo count, cover tint).
- `photos` — id, letter_id, blob_key, width, height, created_at. Bytes encrypted in Blob.
- `postscripts` — id, letter_id, body_enc, created_at. Only allowed once the letter is opened.
- `attempts` — ip, at (for the rate limit).

**Body format:** a structured JSON document (blocks: paragraph with italic/bold/underline marks, heading, quote, divider, photo {photoId, caption, size: small | wide | full, tilt}), not HTML, so it can be re-rendered beautifully forever and sanitised trivially.

**Local development and tests** run without Vercel: storage sits behind a small interface with a Postgres implementation (prod) and a local file implementation (dev/tests); photos likewise (Vercel Blob vs a local folder). The env decides which.

### Screens and motion

All screens sit on the site's `SkyShader` sky, which reacts to state (calmer and darker on the gate, warmer at dusk when a letter is ready, a slow brightening during an opening).

1. **Gate.** Sky, the Cypher mark small at top, one line in Instrument Serif italic ("for future me"), a single password field drawn as an ink line. Wrong password: the line shakes softly. Right: the field dissolves and the sky eases forward into the shelf.
2. **Shelf.** Header "Letters to me" (Bricolage, large, `wdth` 85) with the count and the next opening ("next one opens in 214 days"). Envelopes laid out as cards floating over the sky with slight tilts and parallax on pointer move.
   - *Draft*: an unfolded sheet with "draft" stamp, last edited date.
   - *Sealed*: envelope with a wax seal (mint-deep), title in hand on the front, written date, live countdown in mono ("opens in 3y 41d 06h").
   - *Ready*: envelope glows, seal pulses gently, "ready to open".
   - *Opened*: envelope with the seal broken, letter peeking out.
   - A "write a new letter" card with a pen.
3. **Write.** A tall paper sheet (warm off-white, subtle grain, faint ruled margin) centred over a dimmed sky.
   - Title line at top; the date written automatically in hand ("12 December 2026").
   - Body in Instrument Serif at a generous reading size; headings in Bricolage; quotes indented with a mint rule.
   - Photos: drag, paste or pick; they drop in as prints with a strip of tape, slight tilt, handwritten caption beneath; sizes small / wide / full; drag to move between paragraphs.
   - A small floating toolbar on selection (italic, bold, heading, quote) and a "+" at empty lines (photo, divider).
   - Autosave every few seconds with a quiet status ("saved · 2s ago"), offline-safe (keeps a local copy until the server confirms).
   - "Sign & seal" button at the bottom of the sheet.
4. **Sign & seal.** The sheet scrolls to its end.
   - Reveal: presets (1 year, 5 years, 10 years), a date picker, or "open when…" with a free-text condition. Dated letters open at local midnight (see Time zone).
   - Signature: "with love," then Haziq's name written in Gochi Hand with a stroke-draw animation (typed, rendered as handwriting).
   - A plain-words confirmation: "Once sealed, you can't read or change this until 12 Dec 2031."
   - Press-and-hold the wax seal: wax drips and stamps with the Cypher mark, the sheet folds in thirds, slides into the envelope, the flap closes, and the envelope drifts up into its place on the shelf.
5. **Opening.** Tapping a ready envelope: the sky warms and slows, the envelope comes forward and centres, the seal cracks (small wax fragments), the flap opens, the letter rises out and unfolds to full size, then text and photos fade in line by line, top to bottom. A quiet line at the top: "written 12 December 2026 · 5 years ago". Skip-able with a tap.
6. **Read.** The opened letter as a beautiful long page, the original date and signature, then any postscripts (dated, slightly different ink colour), and an "add a P.S." field.

Reduced motion: every cinematic sequence becomes a short crossfade; countdowns still tick.

### Setup Haziq does once (in Vercel)

1. Add Neon Postgres from the Vercel Marketplace to the project (sets `DATABASE_URL`).
2. Create a Vercel Blob store and connect it (sets `BLOB_READ_WRITE_TOKEN`).
3. Add env vars `LETTER_PASSWORD`, `LETTER_SESSION_SECRET`, `LETTER_KEY` (the builder supplies a one-line command to generate the two secrets). Save `LETTER_KEY` in a password manager.
4. Redeploy.

## Constraints

- Next.js 16 App Router, React 19, TypeScript, existing site CSS variables and fonts, existing `SkyShader` and `CypherMark` components.
- Vercel function request body limit (~4.5 MB): photos are compressed client-side (reuse `lib/chat/media.ts` `compressImage`: WebP ≤ 2048px) before upload.
- Commits as IRSPlays, no co-author trailers; push to `new` only.

## Left to the builder

- Choice of editor engine (a headless editor such as TipTap/ProseMirror, or a custom block editor), as long as the output is the block JSON above and the styling is entirely ours.
- Exact animation timings, envelope/wax art (CSS/SVG/canvas), sky state uniforms.
- Database client and migration approach.
- Test setup (unit tests for crypto, session, time lock, rate limit; Playwright e2e for write → seal → locked → (clock advanced) → open → P.S.).
