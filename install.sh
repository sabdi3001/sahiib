#!/usr/bin/env bash
set -euo pipefail

# === ARP Phase‑1 v6.4 Installer (Ubuntu/Debian) ===
# - Installs Docker, Docker Compose plugin
# - Launches backend/frontend stack
# - Configures Nginx reverse proxy for Slack routes (optional)
# - Configures Cloudflare Tunnel for Slack routes (optional)
# - Seeds Master user + Slack config into DB
#
# Usage:
#   sudo bash scripts/install.sh

if [[ $EUID -ne 0 ]]; then
  echo "Please run as root (sudo)."; exit 1
fi

echo "==> System update"
apt-get update -y

echo "==> Install dependencies"
apt-get install -y ca-certificates curl gnupg lsb-release jq

# --- Docker ---
if ! command -v docker >/dev/null 2>&1; then
  echo "==> Installing Docker"
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/$(. /etc/os-release; echo "$ID")/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  chmod a+r /etc/apt/keyrings/docker.gpg
  echo     "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/$(. /etc/os-release; echo "$ID")     $(. /etc/os-release; echo "$VERSION_CODENAME") stable" |     tee /etc/apt/sources.list.d/docker.list > /dev/null
  apt-get update -y
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi

systemctl enable docker
systemctl start docker

# --- Optional: Nginx + Certbot ---
read -p "Do you want to set up Nginx + Let’s Encrypt for https://arp-slack.example.com (y/N)? " USE_NGINX
USE_NGINX=${USE_NGINX:-N}

if [[ "$USE_NGINX" =~ ^[Yy]$ ]]; then
  apt-get install -y nginx
  if ! command -v certbot >/dev/null 2>&1; then
    apt-get install -y certbot python3-certbot-nginx
  fi
fi

# --- Cloudflared (optional) ---
read -p "Do you want to set up Cloudflare Tunnel for Slack routes (y/N)? " USE_CF
USE_CF=${USE_CF:-N}
if [[ "$USE_CF" =~ ^[Yy]$ ]]; then
  if ! command -v cloudflared >/dev/null 2>&1; then
    echo "==> Installing cloudflared"
    curl -fsSL https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb -o /tmp/cloudflared.deb
    dpkg -i /tmp/cloudflared.deb || true
    apt-get -f install -y
  fi
fi

# --- Gather inputs ---
echo "==> Configuration prompts"
read -p "Public hostname for Slack routes (e.g., arp-slack.example.com): " PUBLIC_HOSTNAME
PUBLIC_BASE_URL="https://${PUBLIC_HOSTNAME}"

read -p "Master email (will be Super Admin & Master): " MASTER_EMAIL
read -s -p "Master temp password: " MASTER_PASS; echo

read -p "Slack Client ID (for OAuth install): " SLACK_CLIENT_ID
read -s -p "Slack Client Secret: " SLACK_CLIENT_SECRET; echo
read -s -p "Slack Signing Secret: " SLACK_SIGNING_SECRET; echo

JWT_SECRET=$(head -c 32 /dev/urandom | base64 | tr -dc A-Za-z0-9 | head -c 40)
echo "Generated JWT secret."

# --- Launch Docker stack ---
echo "==> Building and launching Docker compose stack"
docker compose up -d --build

echo "==> Waiting for backend health..."
for i in {1..60}; do
  if curl -fsS http://localhost:8081/health >/dev/null; then echo "Backend is up."; break; fi
  sleep 2
done

# --- Register Master user ---
echo "==> Registering Master user"
curl -fsS -X POST http://localhost:8081/auth/register   -H "Content-Type: application/json"   -d "{"email":"${MASTER_EMAIL}","name":"Master","password":"${MASTER_PASS}","role":"super_admin","is_master":true}" >/dev/null || true

# --- Login to get JWT ---
JWT=$(curl -fsS -X POST http://localhost:8081/auth/login   -H "Content-Type: application/json"   -d "{"email":"${MASTER_EMAIL}","password":"${MASTER_PASS}"}" | jq -r '.token')

if [[ -z "$JWT" || "$JWT" == "null" ]]; then
  echo "Failed to get JWT; please check credentials."; exit 1
fi

# --- Seed config keys ---
echo "==> Seeding DB config"
curl -fsS -X POST http://localhost:8081/admin/config   -H "Authorization: Bearer ${JWT}" -H "Content-Type: application/json"   -d "{"public_base_url":"${PUBLIC_BASE_URL}","slack_client_id":"${SLACK_CLIENT_ID}","slack_client_secret":"${SLACK_CLIENT_SECRET}","slack_signing_secret":"${SLACK_SIGNING_SECRET}"}" >/dev/null

# --- Nginx config (+cert) ---
if [[ "$USE_NGINX" =~ ^[Yy]$ ]]; then
  echo "==> Configuring Nginx for ${PUBLIC_HOSTNAME}"
  cp nginx/reverse-proxy.conf /etc/nginx/sites-available/arp-slack.conf
  sed -i "s/arp-slack.example.com/${PUBLIC_HOSTNAME}/g" /etc/nginx/sites-available/arp-slack.conf
  ln -sf /etc/nginx/sites-available/arp-slack.conf /etc/nginx/sites-enabled/arp-slack.conf
  nginx -t && systemctl reload nginx

  read -p "Run Certbot to obtain TLS cert for ${PUBLIC_HOSTNAME} now (y/N)? " RUN_CERTBOT
  RUN_CERTBOT=${RUN_CERTBOT:-N}
  if [[ "$RUN_CERTBOT" =~ ^[Yy]$ ]]; then
    certbot --nginx -d "${PUBLIC_HOSTNAME}" --non-interactive --agree-tos -m "${MASTER_EMAIL}" || true
  fi
fi

# --- Cloudflared tunnel ---
if [[ "$USE_CF" =~ ^[Yy]$ ]]; then
  echo "==> Configuring Cloudflare Tunnel"
  mkdir -p /etc/cloudflared
  cp cloudflared/config.sample.yml /etc/cloudflared/config.yml
  sed -i "s/arp-slack.example.com/${PUBLIC_HOSTNAME}/g" /etc/cloudflared/config.yml
  echo "If not already authenticated, you'll be prompted to log in:"
  cloudflared tunnel login || true
  echo "Starting cloudflared as a service..."
  cloudflared service install || true
  systemctl enable cloudflared || true
  systemctl restart cloudflared || true
fi

echo "==> Installer completed."
echo "Frontend: http://localhost:8080"
echo "Backend:  http://localhost:8081/health"
echo "Slack OAuth install URL: ${PUBLIC_BASE_URL}/slack/oauth/install"


read -p "Run security hardening now (UFW, Fail2ban, SSH, backups)? (y/N) " HARDEN
HARDEN=${HARDEN:-N}
if [[ "$HARDEN" =~ ^[Yy]$ ]]; then
  sudo bash scripts/harden.sh
fi

read -p "Apply ADVANCED hardening (Fail2ban for Nginx, rate limits, off-site backups)? (y/N) " ADV
ADV=${ADV:-N}
if [[ "$ADV" =~ ^[Yy]$ ]]; then
  sudo bash scripts/advanced_hardening.sh
fi
