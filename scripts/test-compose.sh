#!/usr/bin/env bash
set -euo pipefail

repo_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
smoke_dir=$(mktemp -d)
project="tk-smoke-$(openssl rand -hex 6)"
compose=(docker compose -p "$project" -f "$repo_dir/docker-compose.yml" -f "$smoke_dir/compose.yml")

export DB_PASSWORD=$(openssl rand -hex 16)
export JWT_SECRET=$(openssl rand -hex 32)

cleanup() {
  local status=$?
  "${compose[@]}" down --volumes --remove-orphans --rmi local || status=1
  rm -rf -- "$smoke_dir"
  exit "$status"
}
trap cleanup EXIT

cat > "$smoke_dir/compose.yml" <<'YAML'
services:
  postgres:
    container_name: !reset null
    ports: !reset []
  backend:
    container_name: !reset null
    ports: !reset []
  frontend:
    container_name: !reset null
    ports: !override
      - target: 80
        host_ip: 127.0.0.1
YAML

"${compose[@]}" up --build --wait --wait-timeout 90
address=$("${compose[@]}" port frontend 80)
export TEST_BROWSER_ORIGIN="http://$address"
curl --fail --silent --show-error --retry 12 --retry-delay 1 --retry-all-errors --max-time 3 \
  "$TEST_BROWSER_ORIGIN/api/v1/cards" >/dev/null
cd "$repo_dir"
npm run test:browser
