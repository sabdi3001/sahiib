#!/usr/bin/env bash
set -euo pipefail

# === ARP v6.5 Hardening Script (Ubuntu/Debian) ===
# - UFW firewall
# - Fail2ban SSH jail + custom rules
# - SSH daemon hardening (protocols, auth, banners, rate limits)
# - Docker daemon minimal hardening (rootless optional)
# - Nginx TLS strong ciphers (if installed)
# - System updates, unattended-upgrades
# - Logrotate for ARP services
# - DB backups via systemd timer (pg_dump)

if [[ $EUID -ne 0 ]]; then
  echo "Please run as root (sudo)."; exit 1
fi

echo "==> Updating system packages"
apt-get update -y && apt-get upgrade -y

echo "==> Installing security packages"
apt-get install -y ufw fail2ban unattended-upgrades apt-listchanges

# --- UFW ---
echo "==> Configuring UFW (allow 22, 80, 443; allow 8080/8081 on localhost only)"
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
# Block 8080/8081 from the internet: only loopback
ufw deny 8080/tcp
ufw deny 8081/tcp
yes | ufw enable || true

# --- Fail2ban ---
echo "==> Configuring Fail2ban for SSH"
cat >/etc/fail2ban/jail.local <<'EOF'
[sshd]
enabled = true
port    = ssh
filter  = sshd
logpath = %(sshd_log)s
maxretry = 5
findtime = 600
bantime  = 3600
EOF
systemctl enable fail2ban
systemctl restart fail2ban

# --- SSH hardening ---
echo "==> Hardening SSH daemon"
SSHD="/etc/ssh/sshd_config"
cp -n "$SSHD" "${SSHD}.bak" || true
sed -i 's/^#*PermitRootLogin .*/PermitRootLogin no/' "$SSHD"
sed -i 's/^#*PasswordAuthentication .*/PasswordAuthentication no/' "$SSHD"
sed -i 's/^#*ChallengeResponseAuthentication .*/ChallengeResponseAuthentication no/' "$SSHD"
sed -i 's/^#*X11Forwarding .*/X11Forwarding no/' "$SSHD"
sed -i 's/^#*UsePAM .*/UsePAM yes/' "$SSHD"
grep -q "^MaxAuthTries" "$SSHD" || echo "MaxAuthTries 3" >> "$SSHD"
grep -q "^LoginGraceTime" "$SSHD" || echo "LoginGraceTime 20" >> "$SSHD"
systemctl restart ssh || systemctl restart sshd || true

# --- Unattended upgrades ---
echo "==> Enabling unattended upgrades"
dpkg-reconfigure -f noninteractive unattended-upgrades || true

# --- Docker daemon tweaks ---
echo "==> Docker daemon basic hardening"
mkdir -p /etc/docker
cat >/etc/docker/daemon.json <<'EOF'
{
  "icc": false,
  "no-new-privileges": true,
  "live-restore": true,
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  }
}
EOF
systemctl restart docker || true

# --- Nginx TLS (if installed) ---
if command -v nginx >/dev/null 2>&1; then
  echo "==> Applying strong TLS defaults for Nginx"
  TLSCONF="/etc/nginx/conf.d/ssl-strong.conf"
  cat >"$TLSCONF" <<'EOF'
ssl_protocols TLSv1.2 TLSv1.3;
ssl_prefer_server_ciphers on;
ssl_ciphers 'ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384:ECDHE-ECDSA-CHACHA20-POLY1305:ECDHE-RSA-CHACHA20-POLY1305:ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256';
ssl_session_timeout 10m;
ssl_session_cache shared:SSL:10m;
ssl_ecdh_curve X25519:secp384r1:secp256r1;
add_header X-Frame-Options DENY;
add_header X-Content-Type-Options nosniff;
add_header Referrer-Policy no-referrer;
add_header Content-Security-Policy "default-src 'self'; frame-ancestors 'none'; base-uri 'self';";
EOF
  nginx -t && systemctl reload nginx || true
fi

# --- Logrotate for ARP logs ---
echo "==> Adding logrotate rules for Docker JSON logs"
cat >/etc/logrotate.d/docker-json <<'EOF'
/var/lib/docker/containers/*/*.log {
  rotate 7
  daily
  compress
  missingok
  delaycompress
  copytruncate
}
EOF

# --- PostgreSQL backups via systemd timer ---
echo "==> Installing pg_dump backup timer"
apt-get install -y postgresql-client || true
mkdir -p /opt/arp-backups
cat >/opt/arp-backups/backup.sh <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
STAMP=$(date +'%Y%m%d-%H%M%S')
TARGET="/opt/arp-backups/arp-${STAMP}.sql.gz"
PGURL="${DATABASE_URL:-postgres://postgres:postgres@localhost:5432/arp}"
pg_dump "$PGURL" | gzip -9 > "$TARGET"
find /opt/arp-backups -type f -name 'arp-*.sql.gz' -mtime +14 -delete
EOF
chmod +x /opt/arp-backups/backup.sh

cat >/etc/systemd/system/arp-backup.service <<'EOF'
[Unit]
Description=ARP DB backup

[Service]
Environment=DATABASE_URL=postgres://postgres:postgres@localhost:5432/arp
Type=oneshot
ExecStart=/opt/arp-backups/backup.sh
Nice=10
IOSchedulingClass=best-effort
IOSchedulingPriority=7
EOF

cat >/etc/systemd/system/arp-backup.timer <<'EOF'
[Unit]
Description=Run ARP DB backup nightly

[Timer]
OnCalendar=*-*-* 02:30:00
Persistent=true

[Install]
WantedBy=timers.target
EOF

systemctl daemon-reload
systemctl enable --now arp-backup.timer

echo "==> Hardening complete."
