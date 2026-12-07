# Cypher chat server

The backend for **hazcreates.dev/chat**: a small Node app that stores messages in SQLite and photos / voice notes
in a folder, and pushes new messages live over a WebSocket. It runs on your own Linux box; the page on Vercel
talks to it at `https://chat-api.hazcreates.dev`.

```
browser ─▶ hazcreates.dev/chat (Vercel)
   └─────▶ chat-api.hazcreates.dev ─▶ playit HTTPS tunnel ─▶ Caddy :443 ─▶ this server 127.0.0.1:8787
```

## 1. Install Node and Caddy (Debian / Ubuntu)

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs
node -v   # must be 22.13 or newer
```

Caddy: follow https://caddyserver.com/docs/install#debian-ubuntu-raspbian (adds their apt repo, then `sudo apt install caddy`).

## 2. Put the server on the box

```bash
sudo useradd --system --home /opt/cypher-chat --shell /usr/sbin/nologin cypherchat
sudo mkdir -p /opt/cypher-chat && sudo chown $USER /opt/cypher-chat
git clone -b new https://github.com/IRSPlays/Portfolio /opt/cypher-chat   # or copy just the chat-server folder
cd /opt/cypher-chat/chat-server
npm ci --omit=dev
mkdir -p data
cp .env.example .env
```

Edit `.env`:

- `CHAT_PASSWORD` — the password you two will type to unlock the chat.
- `SESSION_SECRET` — paste the output of `openssl rand -hex 32`.
- Leave `ALLOWED_ORIGIN=https://hazcreates.dev` and `COOKIE_DOMAIN=.hazcreates.dev`.

```bash
chmod 600 .env
sudo chown -R cypherchat:cypherchat /opt/cypher-chat/chat-server/data /opt/cypher-chat/chat-server/.env
```

## 3. Run it as a service

```bash
sudo cp deploy/cypher-chat.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now cypher-chat
systemctl status cypher-chat          # should say: cypher chat listening on http://127.0.0.1:8787
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8787/me   # 401 = running and locked
```

Logs: `journalctl -u cypher-chat -f`

## 4. Caddy (HTTPS)

```bash
sudo cp deploy/Caddyfile /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

## 5. playit Premium tunnel + DNS

1. On playit.gg create an **HTTPS** tunnel that points at this machine's Caddy (local address `127.0.0.1`, port `443`),
   and add the custom domain `chat-api.hazcreates.dev` to it — playit's guide: https://playit.gg/support/https-tunnel/
2. playit shows a CNAME target. In **Vercel → hazcreates.dev → Domains → DNS records**, add
   `CNAME  chat-api  →  <that target>`.
3. Once DNS is live, Caddy fetches the certificate on the first request (watch `journalctl -u caddy -f`).
4. Check from anywhere: `curl -s -o /dev/null -w "%{http_code}\n" https://chat-api.hazcreates.dev/me` → `401`.

## 6. Point the site at it

Vercel → the portfolio project → Settings → Environment Variables:
`NEXT_PUBLIC_CHAT_API = https://chat-api.hazcreates.dev`, then redeploy. Open https://hazcreates.dev/chat.

## Everyday

- **Update:** `cd /opt/cypher-chat && git pull && cd chat-server && npm ci --omit=dev && sudo systemctl restart cypher-chat`
- **Backup:** copy `chat-server/data/` (the database and every photo / voice note). For a consistent copy,
  `sudo systemctl stop cypher-chat` first, or copy `chat.db`, `chat.db-wal` and `chat.db-shm` together.
- **Change the password / log everyone out:** edit `CHAT_PASSWORD` (and `SESSION_SECRET` to kick existing logins),
  then `sudo systemctl restart cypher-chat`.
- **Wrong-password lockout:** 5 wrong tries in 10 minutes blocks that address for the rest of the window. If the tunnel
  hides real visitor addresses, that block applies to everyone — restarting the service clears it.

## Local development

```bash
cd chat-server && npm install
CHAT_PASSWORD=test SESSION_SECRET=$(openssl rand -hex 32) ALLOWED_ORIGIN=http://localhost:3000 npm start
# in the repo root:
NEXT_PUBLIC_CHAT_API=http://localhost:8787 npm run dev   # open http://localhost:3000/chat
npm test   # server tests
```
