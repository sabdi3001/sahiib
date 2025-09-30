# ARP Super Admin – Phase 1 (v6.1)

**What’s new**
- Slack signing secret verification (HMAC + timestamp) and raw-body parsing.
- Interactive Slack buttons for Approve/Deny/Retry at `/slack/interactive`.
- Optional Nginx reverse‑proxy to publish only that one path.
- MFA login, RBAC tabs, Access Control UI, Quiet Hours & Agent model/memory toggles.
- DB‑first config; portable Docker for quick deployment.

## Quick start
```bash
docker compose up -d --build
# Frontend: http://localhost:8080
# Backend:  http://localhost:8081/health
```

### Seed Master & Slack
```bash
# create Master (or do it via UI)
curl -X POST http://localhost:8081/auth/register   -H "Content-Type: application/json"   -d '{ "email":"you@company.com", "name":"Master", "password":"ChangeMe123!", "role":"super_admin", "is_master":true }'

# add Slack credentials in DB (set these keys): slack_webhook, slack_signing_secret
curl -X POST http://localhost:8081/admin/config   -H "Content-Type: application/json"   -H "Authorization: Bearer <MASTER_JWT>"   -d '{ "slack_webhook":"https://hooks.slack.com/services/XXX/YYY/ZZZ", "slack_signing_secret":"YOUR_SIGNING_SECRET" }'
```

### Cloudflare Tunnel / Nginx
- Prefer **Cloudflare Tunnel**: expose only the hostname that maps to `/slack/interactive`. See `cloudflared/config.sample.yml`.
- Or use **Nginx**: `nginx/reverse-proxy.conf` publishes only `/slack/interactive` and returns 404 for everything else.

### Minimum Specs
CPU 4c (6–8 rec), RAM 8GB (16GB rec), SSD 50GB+, Linux x86_64, reliable outbound internet.

> Set strong `JWT_SECRET` and DB password in production. Use HTTPS. Enable MFA for admins.


## v6.2 Additions
- **Slack App Manifest** (`slack/manifest.yml`) with:
  - Slash command `/arp` → `/slack/commands`
  - Interactivity → `/slack/interactive`
  - (Optional) Events → `/slack/events`
- **Slash command handler** with ephemeral responses:
  - `/arp status | queue | approve <id> | deny <id> | retry <id>`
- **Ephemeral confirmations** on interactive button actions (if `slack_bot_token` provided).
- Updated reverse proxy to allow `/slack/commands` (and optional `/slack/events`).

### Configure Slack (v6.2)
1) Import `slack/manifest.yml` in Slack → *Create App from manifest*.
2) After creation, copy the **Signing Secret** to DB config key `slack_signing_secret`.
3) Install the app to your workspace → copy **Bot User OAuth Token** to DB config key `slack_bot_token`.
4) Ensure your public hostname routes only these paths to backend:
   - `/slack/interactive` (buttons)
   - `/slack/commands` (slash commands)
   - `/slack/events` (optional; used for URL verification now)

### DB config keys to set
- `slack_signing_secret`: from Slack app Basic Information.
- `slack_webhook`: for simple message posting (optional when using Bot token).
- `slack_bot_token`: if you want ephemeral & rich API responses.

### Test quickly
```bash
# Pending approvals
curl -X POST http://localhost:8081/admin/approvals -H "x-user-email: you@company.com"  # (if you add a route later to create)
# Use Slack: /arp queue, /arp approve 123, etc. Replies appear ephemerally.
```


## v6.3 Additions — Slack OAuth Installer
- **/slack/oauth/install** builds the Slack OAuth URL from DB config keys:
  - `slack_client_id`
  - `public_base_url` (e.g., `https://arp-slack.example.com`)
- **/slack/oauth/callback** exchanges `code` for the **Bot User OAuth Token** and stores it in DB as `slack_bot_token` (plus `slack_team`).

### Configure (one time)
1) Add DB config keys (Master can POST via `/admin/config`):
```json
{
  "slack_client_id": "YOUR_CLIENT_ID",
  "slack_client_secret": "YOUR_CLIENT_SECRET",
  "public_base_url": "https://arp-slack.example.com",
  "slack_signing_secret": "YOUR_SIGNING_SECRET"
}
```
2) Visit: `https://arp-slack.example.com/slack/oauth/install` → authorize → token auto‑saved.
3) (Optional) Keep `slack_webhook` if you still want webhook-style messages alongside Bot API.

### Security
- **State** is validated (one‑time use, 10‑minute TTL).
- Only OAuth routes + Slack endpoints need to be Internet‑exposed.
- Everything else stays on your intranet.



## v6.4 Additions — One‑Command Installer
Run:
```bash
sudo bash scripts/install.sh
```
The installer:
- Installs Docker + Compose, (optional) Nginx + Certbot, (optional) Cloudflared
- Prompts for **public hostname**, **Master email/password**, **Slack app credentials**
- Launches the Docker stack and seeds DB config (OAuth + signing secret)
- Writes/activates Nginx or Cloudflared configs for **/slack/** routes

Helper scripts:
- `scripts/uninstall.sh` – cleanly stops stack; optional cleanup
- `scripts/seed_master.sh <email> <password>` – create/login Master; prints JWT
- `scripts/seed_config.sh <MASTER_JWT> '<json>'` – POST raw JSON to `/admin/config`
- `scripts/setup_nginx.sh <hostname>` – only Nginx proxy setup
- `scripts/setup_cloudflared.sh <hostname>` – only Cloudflared setup

> Note: Cloudflared `login` requires a browser flow once. After that, the service runs headless.



## v6.5 Additions — Security Hardening
Run after install (or let the installer run it for you):
```bash
sudo bash scripts/harden.sh
```
What it does:
- **Firewall (UFW):** allow 22/80/443, deny 8080/8081 from the internet (intranet only)
- **Fail2ban:** SSH jail (5 tries → 1 hour ban), logs monitored
- **SSH Hardening:** no root login, no password auth, reduce auth tries
- **Unattended Upgrades:** enable automatic OS security updates
- **Docker daemon:** disable container inter-communication, no-new-privileges, log rotation
- **Nginx TLS:** strong ciphers & security headers (if Nginx installed)
- **Logrotate:** rotate Docker JSON logs daily
- **DB Nightly Backups:** `pg_dump` at 02:30, 14-day retention (`/opt/arp-backups`)

> Tip: If your DB runs in Docker only, point `DATABASE_URL` in `/etc/systemd/system/arp-backup.service` to `postgres://postgres:postgres@127.0.0.1:5432/arp` via `docker run -p` or adjust to `db` service address from within a helper container.


## v6.6 Additions — Advanced Hardening + KPI Engine + Personnel Table
- **Advanced Hardening** (`scripts/advanced_hardening.sh`): Fail2ban jails for Slack endpoints, Nginx rate limiting, UFW SSH rate-limit, off-site S3/Wasabi backup hook, and secrets encryption scaffold (age/sops ready).
- **Weekly KPI Engine**: role KPIs with targets (backend/services/kpis.js), evaluator (backend/services/kpiEvaluator.js), new tables `agent_metrics`, `agent_ratings`, and a scheduler (`startSchedulersV66`) that runs Sundays (ET).
- **Personnel Table UI**: new tab that shows Agent Title, Tasks/Role, Model/Platform, and color-coded 1–5 rating updated weekly.

### Seeding metrics (example)
Insert metrics for last week to test scoring:
```sql
insert into agent_metrics(agent_id,key,value,period_start,period_end)
values (1,'coverage',88,'2025-09-14','2025-09-21'),
       (1,'defect_detection_rate',92,'2025-09-14','2025-09-21');
```
Then trigger the evaluator (or wait for Sunday):
```
# curl -X POST http://localhost:8081/admin/run-kpi  (add a route if desired)
```

> All quiet-hours and Slack escalation rules continue to apply. Ratings flow into the Personnel tab automatically after each weekly run.
