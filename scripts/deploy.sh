#!/usr/bin/env bash
# Deploy the checked-out revision on this host.
#
# The CD workflow fetches and resets the checkout before calling this script.
# Run it by hand from any checkout whose origin is the deployment repository.
set -euo pipefail

cd "$(dirname "$0")/.."

# A 2 GB host cannot build all images at once; keep one build at a time.
export COMPOSE_PARALLEL_LIMIT="${COMPOSE_PARALLEL_LIMIT:-1}"

bootstrap_env() {
  random_secret() {
    if command -v openssl >/dev/null 2>&1; then
      openssl rand -base64 32 | tr -d '\n'
    else
      head -c 32 /dev/urandom | base64 | tr -d '\n'
    fi
  }

  if [ ! -f .env ]; then
    echo "deploy: creating .env from deploy/env.production.example"
    cp deploy/env.production.example .env
    auth_secret="$(random_secret)"
    agent_token="$(random_secret)"
    sed -i "s|^BETTER_AUTH_SECRET=.*|BETTER_AUTH_SECRET=${auth_secret}|" .env
    sed -i "s|^AGENT_SERVICE_TOKEN=.*|AGENT_SERVICE_TOKEN=${agent_token}|" .env
    chmod 600 .env
  fi

  for key in BETTER_AUTH_SECRET AGENT_SERVICE_TOKEN; do
    if ! grep -qE "^${key}=.+$" .env; then
      echo "deploy: ${key} is empty in .env" >&2
      exit 1
    fi
  done
}

# Install the site from deploy/Caddyfile and validate the full Caddy config.
# Skipped on hosts without Caddy or without non-interactive sudo.
sync_caddy() {
  local target=/etc/caddy/apps/mira.caddy

  if ! command -v caddy >/dev/null 2>&1 || [ ! -d /etc/caddy/apps ]; then
    echo "deploy: Caddy not found on this host, skipping site install" >&2
    return 0
  fi
  if ! sudo -n true 2>/dev/null; then
    echo "deploy: passwordless sudo unavailable, skipping Caddy install" >&2
    return 0
  fi
  if sudo test -f "$target" && sudo cmp -s deploy/Caddyfile "$target"; then
    echo "deploy: Caddy site is up to date"
    return 0
  fi

  echo "deploy: installing Caddy site"
  if sudo test -f "$target"; then
    sudo cp "$target" "$target.bak"
  fi
  sudo install -m 644 deploy/Caddyfile "$target"
  if ! sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null; then
    echo "deploy: Caddy config is invalid, rolling back" >&2
    if sudo test -f "$target.bak"; then
      sudo cp "$target.bak" "$target"
    fi
    exit 1
  fi
  sudo systemctl reload caddy
}

bootstrap_env
sync_caddy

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
