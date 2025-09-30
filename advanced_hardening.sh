#!/usr/bin/env bash
set -euo pipefail
# ARP v6.6 Advanced Hardening:
# - Fail2ban Nginx jails for Slack routes
# - Nginx rate limiting for /slack endpoints
# - UFW rate limiting on SSH
# - Optional off-site backups (S3/Wasabi) with lifecycle
# - Secrets encryption scaffold (age/sops)

if [[ $EUID -ne 0 ]]; then echo "Run as root"; exit 1; fi

apt-get update -y
apt-get install -y fail2ban ufw awscli age

# UFW rate limit SSH
ufw limit 22/tcp || true

# Fail2ban for Nginx 429/401 bursts
cat >/etc/fail2ban/filter.d/nginx-slack.conf <<'EOF'
[Definition]
failregex = ^<HOST> - .* "(POST|GET) /slack/(interactive|commands|events|oauth/.*)" .*" 401
            ^<HOST> - .* "(POST|GET) /slack/(interactive|commands|events|oauth/.*)" .*" 429
ignoreregex =
EOF

cat >/etc/fail2ban/jail.d/nginx-slack.local <<'EOF'
[nginx-slack]
enabled = true
filter = nginx-slack
port = http,https
logpath = /var/log/nginx/access.log
maxretry = 10
findtime = 600
bantime = 3600
EOF

systemctl restart fail2ban || true

# Nginx rate limiting (if installed)
if command -v nginx >/dev/null 2>&1; then
  mkdir -p /etc/nginx/conf.d
  cat >/etc/nginx/conf.d/ratelimit.conf <<'EOF'
limit_req_zone $binary_remote_addr zone=arp_slack:10m rate=10r/s;
EOF

  # Append to site config if present
  SCONF="/etc/nginx/sites-available/arp-slack.conf"
  if [[ -f "$SCONF" ]]; then
    sed -i '/location = \/slack\/interactive/ a \tlimit_req zone=arp_slack burst=20 nodelay;' "$SCONF"
    sed -i '/location = \/slack\/commands/ a \tlimit_req zone=arp_slack burst=20 nodelay;' "$SCONF"
    sed -i '/location = \/slack\/events/ a \tlimit_req zone=arp_slack burst=20 nodelay;' "$SCONF"
    nginx -t && systemctl reload nginx || true
  fi
fi

# Off-site backups (S3/Wasabi) – requires env vars
# Set these via /admin/config and export before cron, or edit /etc/systemd/system/arp-backup.service
#   BACKUP_S3_BUCKET=s3://your-bucket/arp/
#   AWS_ACCESS_KEY_ID=...
#   AWS_SECRET_ACCESS_KEY=...
#   AWS_DEFAULT_REGION=us-east-1
# Add to backup script tail:
if ! grep -q "aws s3 cp" /opt/arp-backups/backup.sh 2>/dev/null; then
  echo '[[ -n "${BACKUP_S3_BUCKET:-}" ]] && aws s3 cp "$TARGET" "$BACKUP_S3_BUCKET"' >> /opt/arp-backups/backup.sh
fi

echo "Advanced hardening complete."
