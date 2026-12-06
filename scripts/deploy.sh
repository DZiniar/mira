#!/usr/bin/env bash
# Deploy the checked-out revision on this host.
#
# The CD workflow fetches and resets the checkout before calling this script.
# Run it by hand from any checkout whose origin is the deployment repository.
set -euo pipefail

cd "$(dirname "$0")/.."

# A 2 GB host cannot build all images at once; keep one build at a time.
export COMPOSE_PARALLEL_LIMIT="${COMPOSE_PARALLEL_LIMIT:-1}"

echo "deploy: building images for $(git rev-parse --short HEAD)"
docker compose build
docker compose up -d --remove-orphans

health() {
  local service="$1"
  docker compose ps -q "$service" |
    xargs -r docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}'
}

echo "deploy: waiting for services to become healthy"
for _ in $(seq 1 90); do
  if [ "$(health web)" = healthy ] &&
    [ "$(health api)" = healthy ] &&
    [ "$(health agent)" = healthy ]; then
    break
  fi
  sleep 2
done

failed=0
for service in web api agent; do
  state="$(health "$service")"
  echo "deploy: $service -> $state"
  case "$service:$state" in
    web:healthy | api:healthy | agent:healthy) ;;
    *) failed=1 ;;
  esac
done

if [ "$failed" -ne 0 ]; then
  echo "deploy: services did not become healthy" >&2
  docker compose ps >&2
  docker compose logs --tail=80 >&2
  exit 1
fi

echo "deploy: $(git rev-parse --short HEAD) is live"
