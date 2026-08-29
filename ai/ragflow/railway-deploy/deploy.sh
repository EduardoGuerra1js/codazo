#!/usr/bin/env bash
# Create missing Railway services, copy .env into ragflow-cpu, upload images.
# Usage (from ai/ragflow, already linked):  ./railway-deploy/deploy.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if ! railway whoami >/dev/null 2>&1; then
  echo "Run: railway login" >&2
  exit 1
fi

have_service() {
  local want="$1"
  railway service list --json | python3 -c '
import json, sys
want = sys.argv[1].lower()
raw = json.load(sys.stdin)
if isinstance(raw, list):
    items = raw
elif isinstance(raw, dict):
    items = raw.get("services") or raw.get("data") or []
    if isinstance(items, dict):
        items = items.get("edges") or items.get("nodes") or []
else:
    items = []
for item in items:
    if isinstance(item, dict) and "node" in item:
        item = item["node"]
    name = str(item.get("name") or item.get("serviceName") or "")
    if name.lower() == want:
        sys.exit(0)
sys.exit(1)
' "$want"
}

for svc in redis infinity ragflow-cpu; do
  if have_service "$svc"; then
    echo "service $svc exists"
  else
    echo "creating service $svc"
    railway add --service "$svc" --json
  fi
done

have_volume() {
  local mount="$1"
  railway volume list --json | python3 -c '
import json, sys
want = sys.argv[1]
raw = json.load(sys.stdin)
items = raw if isinstance(raw, list) else raw.get("volumes") or raw.get("data") or []
for item in items:
    if isinstance(item, dict) and "node" in item:
        item = item["node"]
    mount = str(item.get("mountPath") or item.get("mount_path") or "")
    if mount == want:
        sys.exit(0)
sys.exit(1)
' "$mount"
}

if have_volume /var/infinity; then
  echo "volume /var/infinity exists"
else
  echo "creating infinity volume"
  railway volume add --service infinity --mount-path /var/infinity --json
fi

if have_volume /data; then
  echo "volume /data exists"
else
  echo "creating redis volume"
  railway volume add --service redis --mount-path /data --json
fi

set -a
# shellcheck disable=SC1091
source "$ROOT/.env"
set +a

: "${REDIS_PASSWORD:?REDIS_PASSWORD missing in .env}"
: "${POSTGRES_HOST:?POSTGRES_HOST missing in .env}"
: "${S3_ACCESS_KEY:?S3_ACCESS_KEY missing in .env}"
: "${MISTRAL_OCR_API_KEY:?MISTRAL_OCR_API_KEY missing in .env}"
: "${ANTHROPIC_API_KEY:?ANTHROPIC_API_KEY missing in .env}"

railway variable set --service redis --skip-deploys \
  "REDIS_PASSWORD=${REDIS_PASSWORD}"

railway variable set --service ragflow-cpu --skip-deploys \
  PORT=80 \
  DOC_ENGINE=infinity \
  DB_TYPE=postgres \
  DEVICE=cpu \
  API_PROXY_SCHEME=python \
  REGISTER_ENABLED=1 \
  ENABLE_REGISTER=1 \
  USE_DOCLING=false \
  STORAGE_IMPL=AWS_S3 \
  DOTNET_SYSTEM_GLOBALIZATION_INVARIANT=1 \
  "POSTGRES_HOST=${POSTGRES_HOST}" \
  "POSTGRES_PORT=${POSTGRES_PORT:-5432}" \
  "POSTGRES_DBNAME=${POSTGRES_DBNAME}" \
  "POSTGRES_USER=${POSTGRES_USER}" \
  "POSTGRES_PASSWORD=${POSTGRES_PASSWORD}" \
  "S3_ENDPOINT_URL=${S3_ENDPOINT_URL}" \
  "S3_ACCESS_KEY=${S3_ACCESS_KEY}" \
  "S3_SECRET_KEY=${S3_SECRET_KEY}" \
  "S3_REGION=${S3_REGION:-us-east-2}" \
  "S3_BUCKET=${S3_BUCKET}" \
  "MISTRAL_OCR_API_KEY=${MISTRAL_OCR_API_KEY}" \
  "MISTRAL_OCR_BASE_URL=${MISTRAL_OCR_BASE_URL:-https://api.mistral.ai/v1}" \
  "MISTRAL_OCR_TABLE_FORMAT=${MISTRAL_OCR_TABLE_FORMAT:-html}" \
  "ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}" \
  "REDIS_PASSWORD=${REDIS_PASSWORD}" \
  'REDIS_HOST=${{redis.RAILWAY_PRIVATE_DOMAIN}}' \
  'INFINITY_HOST=${{infinity.RAILWAY_PRIVATE_DOMAIN}}'

if railway domain list --service ragflow-cpu --json | python3 -c '
import json, sys
raw = json.load(sys.stdin)
items = raw if isinstance(raw, list) else raw.get("domains") or []
sys.exit(0 if items else 1)
'; then
  echo "domain already attached to ragflow-cpu"
else
  railway domain --service ragflow-cpu --port 80
fi

echo "uploading redis"
railway up "$ROOT/railway-deploy/redis" --path-as-root --service redis -d -y
echo "uploading infinity"
railway up "$ROOT/railway-deploy/infinity" --path-as-root --service infinity -d -y
echo "uploading ragflow-cpu"
railway up "$ROOT/railway-deploy/ragflow-cpu" --path-as-root --service ragflow-cpu -d -y

echo
echo "Deploy started. Watch with:"
echo "  railway logs --service ragflow-cpu"
echo "  railway domain list --service ragflow-cpu"
echo "Health: curl -sS https://<domain>/api/v1/system/healthz"
