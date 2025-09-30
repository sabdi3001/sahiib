#!/usr/bin/env bash
set -euo pipefail
JWT="${1:-}"
if [[ -z "$JWT" ]]; then echo "Usage: bash scripts/seed_config.sh <MASTER_JWT>"; exit 1; fi
shift
curl -fsS -X POST http://localhost:8081/admin/config -H "Authorization: Bearer ${JWT}" -H "Content-Type: application/json" -d "$*" || true
