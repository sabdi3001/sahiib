#!/usr/bin/env bash
set -euo pipefail
MASTER_EMAIL="${1:-}"; MASTER_PASS="${2:-}"
if [[ -z "${MASTER_EMAIL}" || -z "${MASTER_PASS}" ]]; then
  echo "Usage: bash scripts/seed_master.sh <email> <password>"; exit 1
fi
curl -fsS -X POST http://localhost:8081/auth/register -H "Content-Type: application/json"   -d "{"email":"${MASTER_EMAIL}","name":"Master","password":"${MASTER_PASS}","role":"super_admin","is_master":true}" || true
TOKEN=$(curl -fsS -X POST http://localhost:8081/auth/login -H "Content-Type: application/json"   -d "{"email":"${MASTER_EMAIL}","password":"${MASTER_PASS}"}" | jq -r '.token')
echo "$TOKEN"
