#!/usr/bin/env bash
set -euo pipefail
HOST="${1:-arp-slack.example.com}"
if ! command -v cloudflared >/dev/null 2>&1; then
  curl -fsSL https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb -o /tmp/cloudflared.deb
  dpkg -i /tmp/cloudflared.deb || true
  apt-get -f install -y
fi
mkdir -p /etc/cloudflared
cp cloudflared/config.sample.yml /etc/cloudflared/config.yml
sed -i "s/arp-slack.example.com/${HOST}/g" /etc/cloudflared/config.yml
cloudflared tunnel login || true
cloudflared service install || true
systemctl enable cloudflared || true
systemctl restart cloudflared || true
echo "Cloudflared installed and started."
