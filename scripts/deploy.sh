#!/usr/bin/env bash
# Deploy the checked-out revision on this host.
#
# The CD workflow fetches and resets the checkout before calling this script.
# Run it by hand from any checkout whose origin is the deployment repository.
set -euo pipefail

cd "$(dirname "$0")/.."

# A 2 GB host cannot build all images at once; keep one build at a time.
export COMPOSE_PARALLEL_LIMIT="${COMPOSE_PARALLEL_LIMIT:-1}"

# The app reads its environment from .env. With the OpenBao backend, .env is a
# rendered copy of secret/mira: edit secrets in OpenBao, not in .env. Set
# MIRA_SECRETS_BACKEND=env to keep the old behaviour and skip OpenBao.
SECRETS_BACKEND="${MIRA_SECRETS_BACKEND:-openbao}"
OPENBAO_STATE_DIR="${OPENBAO_STATE_DIR:-.openbao}"
OPENBAO_URL="${OPENBAO_URL:-http://127.0.0.1:18200}"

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

# Run the bao CLI inside the compose service. A separate function per token
# keeps root and deploy tokens out of the parent shell environment.
bao() {
  local token="$1"
  shift
  docker compose exec -T openbao \
    env BAO_ADDR="http://127.0.0.1:8200" BAO_TOKEN="$token" bao "$@"
}

bao_anon() {
  docker compose exec -T openbao \
    env BAO_ADDR="http://127.0.0.1:8200" bao "$@"
}

bao_status() {
  docker compose exec -T openbao \
    env BAO_ADDR="http://127.0.0.1:8200" bao status -format=json 2>/dev/null || true
}

openbao_ready() {
  curl -fsS -o /dev/null \
    "${OPENBAO_URL}/v1/sys/health?uninitcode=200&sealedcode=200&standbycode=200"
}

start_openbao() {
  docker compose up -d openbao
  for _ in $(seq 1 60); do
    if openbao_ready 2>/dev/null; then
      return 0
    fi
    sleep 1
  done
  echo "deploy: OpenBao did not start" >&2
  docker compose logs --tail=40 openbao >&2
  exit 1
}

# Initialise the store once and keep the unseal key and root token in
# .openbao/ (mode 600). Unsealing with a host-local key is honest but modest:
# anyone who owns this account can unseal. Use a KMS auto-unseal for anything
# stronger.
init_openbao() {
  local init_file="$OPENBAO_STATE_DIR/init.json"

  mkdir -p "$OPENBAO_STATE_DIR"
  chmod 700 "$OPENBAO_STATE_DIR"

  local status
  status="$(bao_status)"
  if ! grep -q '"initialized": true' <<<"$status"; then
    if [ -f "$init_file" ]; then
      echo "deploy: OpenBao has no data but $init_file exists, re-initialising" >&2
      mv "$init_file" "$init_file.stale.$(date +%s)"
    fi
    echo "deploy: initialising OpenBao"
    umask 077
    bao_anon operator init -format=json -key-shares=1 -key-threshold=1 >"$init_file"
    chmod 600 "$init_file"
  elif [ ! -f "$init_file" ]; then
    echo "deploy: OpenBao is initialised but $init_file is missing." >&2
    echo "deploy: restore the unseal key, or wipe the openbao-data volume to start over." >&2
    exit 1
  fi

  UNSEAL_KEY="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["unseal_keys_b64"][0])' "$init_file")"
  ROOT_TOKEN="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["root_token"])' "$init_file")"

  if ! grep -q '"sealed": false' <<<"$(bao_status)"; then
    echo "deploy: unsealing OpenBao"
    bao_anon operator unseal "$UNSEAL_KEY" >/dev/null
  fi
}

# Make sure KV v2 is mounted, the deploy policy exists and .openbao/deploy-token
# holds a working token. The token only reaches secret/mira.
setup_openbao_access() {
  local token_file="$OPENBAO_STATE_DIR/deploy-token" mounts

  mounts="$(bao "$ROOT_TOKEN" secrets list -format=json)"
  if ! grep -q '"secret/"' <<<"$mounts"; then
    bao "$ROOT_TOKEN" secrets enable -path=secret kv-v2 >/dev/null
  fi
  bao "$ROOT_TOKEN" policy write mira-deploy - <deploy/openbao-policy.hcl >/dev/null

  DEPLOY_TOKEN="$(cat "$token_file" 2>/dev/null || true)"
  if [ -n "$DEPLOY_TOKEN" ] && ! bao "$DEPLOY_TOKEN" token lookup >/dev/null 2>&1; then
    echo "deploy: stored OpenBao token is invalid, creating a new one" >&2
    DEPLOY_TOKEN=""
  fi
  if [ -z "$DEPLOY_TOKEN" ]; then
    DEPLOY_TOKEN="$(bao "$ROOT_TOKEN" token create -orphan -policy=mira-deploy -field=token)"
    printf '%s\n' "$DEPLOY_TOKEN" >"$token_file"
    chmod 600 "$token_file"
  fi
}

# First run: copy the existing .env into secret/mira. After that OpenBao is the
# source of truth and .env is overwritten on every deploy.
seed_openbao() {
  if bao "$DEPLOY_TOKEN" kv get -format=json secret/mira >/dev/null 2>&1; then
    return 0
  fi

  echo "deploy: importing .env into OpenBao secret/mira"
  local args=() line key value
  while IFS= read -r line || [ -n "$line" ]; do
    case "$line" in '' | '#'*) continue ;; esac
    key="${line%%=*}"
    value="${line#*=}"
    case "$key" in '' | *[!A-Za-z0-9_]*) continue ;; esac
    [ -n "$value" ] && args+=("$key=$value")
  done <.env

  if [ "${#args[@]}" -eq 0 ]; then
    echo "deploy: .env has no values to import" >&2
    exit 1
  fi
  bao "$DEPLOY_TOKEN" kv put secret/mira "${args[@]}" >/dev/null
}

# Render .env from deploy/env.production.example plus secret/mira. The template
# keeps the comments and defaults; secrets win when the same key is present.
render_env() {
  local kv_file tmp
  kv_file="$(mktemp)"
  tmp="$(mktemp .env.XXXXXX)"
  chmod 600 "$kv_file" "$tmp"
  bao "$DEPLOY_TOKEN" kv get -format=json secret/mira >"$kv_file"

  SECRETS_FILE="$kv_file" python3 - deploy/env.production.example "$tmp" <<'PY'
import json, os, sys

with open(os.environ["SECRETS_FILE"], encoding="utf-8") as handle:
    values = json.load(handle)["data"]["data"]
template, output = sys.argv[1], sys.argv[2]

lines = []
seen = set()
with open(template, encoding="utf-8") as handle:
    for raw in handle:
        line = raw.rstrip("\n")
        if "=" in line and not line.lstrip().startswith("#"):
            key = line.split("=", 1)[0]
            if key in values:
                line = f"{key}={values[key]}"
                seen.add(key)
        lines.append(line)

extra = sorted(set(values) - seen)
if extra:
    lines.extend(["", "# Values stored in OpenBao but not in the template."])
    lines.extend(f"{key}={values[key]}" for key in extra)

with open(output, "w", encoding="utf-8") as handle:
    handle.write("\n".join(lines) + "\n")
PY

  rm -f "$kv_file"
  if cmp -s "$tmp" .env; then
    rm -f "$tmp"
  else
    mv "$tmp" .env
    echo "deploy: rendered .env from OpenBao"
  fi
}

sync_secrets() {
  if [ "$SECRETS_BACKEND" = env ]; then
    echo "deploy: MIRA_SECRETS_BACKEND=env, using .env as-is" >&2
    return 0
  fi
  start_openbao
  init_openbao
  setup_openbao_access
  seed_openbao
  render_env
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
sync_secrets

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
  if [ "$(health openbao)" = healthy ] &&
    [ "$(health web)" = healthy ] &&
    [ "$(health api)" = healthy ] &&
    [ "$(health agent)" = healthy ]; then
    break
  fi
  sleep 2
done

failed=0
for service in openbao web api agent; do
  state="$(health "$service")"
  echo "deploy: $service -> $state"
  case "$service:$state" in
    openbao:healthy | web:healthy | api:healthy | agent:healthy) ;;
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
