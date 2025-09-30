#!/usr/bin/env bash
set -euo pipefail
echo "==> Stopping containers"
docker compose down || true
echo "==> (Optional) remove PostgreSQL volume (pgdata)? y/N"
read ANS; if [[ "$ANS" =~ ^[Yy]$ ]]; then docker volume rm $(docker volume ls -q | grep pgdata) || true; fi
echo "==> (Optional) remove Nginx site config? y/N"
read ANS; if [[ "$ANS" =~ ^[Yy]$ ]]; then rm -f /etc/nginx/sites-enabled/arp-slack.conf /etc/nginx/sites-available/arp-slack.conf; systemctl reload nginx || true; fi
echo "==> (Optional) disable cloudflared service? y/N"
read ANS; if [[ "$ANS" =~ ^[Yy]$ ]]; then systemctl disable cloudflared || true; systemctl stop cloudflared || true; fi
echo "Done."
