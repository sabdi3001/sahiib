#!/usr/bin/env bash
set -euo pipefail
HOST="${1:-arp-slack.example.com}"
apt-get update -y
apt-get install -y nginx
cp nginx/reverse-proxy.conf /etc/nginx/sites-available/arp-slack.conf
sed -i "s/arp-slack.example.com/${HOST}/g" /etc/nginx/sites-available/arp-slack.conf
ln -sf /etc/nginx/sites-available/arp-slack.conf /etc/nginx/sites-enabled/arp-slack.conf
nginx -t && systemctl reload nginx
echo "Nginx configured for ${HOST}. Use certbot to add TLS."
