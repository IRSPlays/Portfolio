# /letter setup

`/letter` is a private, password-protected space for letters to future you. It is never indexed: every response
under `/letter` sends `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet, noimageindex`, the page carries robots
`noindex`, and it is not in `robots.txt`, the sitemap, or linked from anywhere.

## One-time setup in Vercel

1. **Database.** In the Vercel project, open *Storage*, add **Neon Postgres** from the Marketplace and connect it to
   this project. That sets `DATABASE_URL`. The tables are created on first use.
2. **Photos.** In *Storage*, create a **Blob** store and connect it. That sets `BLOB_READ_WRITE_TOKEN` (older stores) or `BLOB_STORE_ID` (newer ones, which sign in with Vercel's own token).
   Photos are encrypted before upload and are only served back through the signed-in API.
3. **Secrets.** In *Settings → Environment Variables* (Production, and Preview if you want it there), add:

   | Name | Value |
   | --- | --- |
   | `LETTER_PASSWORD` | the password you'll type at the gate — make it long (a passphrase); the gate allows 5 tries per 15 min per network and 50 wrong tries an hour overall |
   | `LETTER_SESSION_SECRET` | output of the command below |
   | `LETTER_KEY` | output of the command below (run it again; use a different value) |

   ```bash
   openssl rand -base64 32
   ```

4. Redeploy.

> **Keep `LETTER_KEY` in your password manager.** Every letter body and photo is encrypted with it.
> Lose it and the letters can't be read by anyone, including you. Changing it later makes existing letters unreadable.
> `LETTER_PASSWORD` and `LETTER_SESSION_SECRET` can be changed any time (changing the secret signs you out).

## Using it

- Sign in at `/letter`. The session lasts 30 days on that device.
- Five wrong passwords from one address within 15 minutes locks the gate for a while.
- A dated letter opens at midnight on the chosen day, in the time zone of the device you sealed it on.
- An "open when…" letter has no date. To open it, tap it, type the moment exactly as written on the envelope, and hold
  to break the seal. It unlocks 24 hours later; until then you can cancel and keep it sealed.
- **Download backup** (bottom of the shelf) saves every letter and photo as one JSON file, still encrypted.
  It is safe to keep anywhere; reading it needs `LETTER_KEY`.

## Local development

Nothing from Vercel is needed locally. Without `DATABASE_URL` the letters live in an embedded Postgres (PGlite) under
`LETTER_DATA_DIR` (default `.letter-data`, git-ignored), and without `BLOB_READ_WRITE_TOKEN` photos go to
`$LETTER_DATA_DIR/photos`.

```bash
LETTER_PASSWORD=dev LETTER_SESSION_SECRET=dev LETTER_KEY=$(openssl rand -base64 32) npx next dev
```

Tests:

```bash
npm run test:letter
```

```bash
BASE=http://localhost:3000 bash scripts/letter-e2e/headers.sh
```

The end-to-end run needs the dev server started with `LETTER_FAKE_NOW_FILE=/some/file` (it moves the server clock;
ignored in production), then:

```bash
LETTER_E2E_PASSWORD=dev NOW_FILE=/some/file BASE=http://localhost:3000 node scripts/letter-e2e/e2e.cjs
```

Add `DEVICE=iphone` to run it as an iPhone 15.
