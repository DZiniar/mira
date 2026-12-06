# Deploying Mira on the VPS

Mira runs as three Docker Compose services on one host behind the shared host
Caddy, the same pattern as Rig:

- `web` — nginx with the built frontend, also proxies `/api` to `api`
- `api` — Hono on Node, SQLite and uploads on a named volume
- `agent` — FastAPI + LangGraph on Python

Only `web` is published, on `127.0.0.1:18080`. Caddy terminates TLS and proxies
`mira.dziniar.dev` to it. Redis and the monitoring stack are not part of this
compose file yet; their skeleton lives in [`infra/`](../infra/).

## Pipeline

1. Push to `main` runs [CI](../.github/workflows/ci.yml).
2. When CI succeeds, [Deploy](../.github/workflows/deploy.yml) opens an SSH
   session to the host.
3. The host fetches and resets its checkout to the exact commit CI passed.
4. [scripts/deploy.sh](../scripts/deploy.sh) builds the images, starts the
   services and waits for all three health checks.

`Deploy` can also be dispatched by hand from the Actions tab.

## GitHub configuration

Repository secrets (same names as Rig):

| Secret | Value |
| --- | --- |
| `VPS_HOST` | Server address |
| `VPS_USER` | SSH user that owns the checkout and can run Docker |
| `VPS_SSH_KEY` | Private half of the deploy key |
| `VPS_KNOWN_HOSTS` | `ssh-keyscan -t ed25519` output for the host |
| `VPS_PATH` | Absolute path of the checkout, e.g. `/home/admin/mira` |

Use a dedicated key for deployment, not a personal one. Add its public half to
`~/.ssh/authorized_keys` on the server. The workflow uses the `production`
environment, which is where approvals or protection rules belong.

## Host setup

```sh
git clone https://github.com/DZiniar/mira.git ~/mira
cd ~/mira
cp .env.example .env
```

Fill `.env` on the host. Required for production:

| Variable | Value |
| --- | --- |
| `BETTER_AUTH_SECRET` | `openssl rand -base64 32` |
| `AGENT_SERVICE_TOKEN` | `openssl rand -base64 32` |
| `OPENCODE_API_KEY` | OpenCode Go key, or leave empty for mock replies |
| `DEMO_ACCESS` | `true` only if the shared demo account is intended |
| `PUBLIC_APP_URL` | `https://mira.dziniar.dev` (read by compose) |

`BETTER_AUTH_URL` and `APP_ORIGINS` are set from `PUBLIC_APP_URL` by compose;
`.env` values are overridden there.

The API container runs migrations and seeds the three demo databases on first
start. SQLite, uploads and demo databases share the `mira-data` volume.

Caddy: copy the site file and reload.

```sh
sudo cp deploy/Caddyfile /etc/caddy/apps/mira.caddy
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

Point a DNS `A`/`AAAA` record for `mira.dziniar.dev` at the host. To use another
domain, set `MIRA_DOMAIN` for Caddy and `PUBLIC_APP_URL` for compose.

Firewall: keep `18080` on loopback only; open `80` and `443` for Caddy.

## Manual deploy and rollback

```sh
cd ~/mira
git fetch origin
git reset --hard <sha>
bash scripts/deploy.sh
```

Rollback is the same command with the previous SHA. Images are built on the
host, so no registry is involved.

## Checks

```sh
docker compose ps
curl -fsS https://mira.dziniar.dev/healthz
curl -fsS https://mira.dziniar.dev/api/health
```

The deploy script fails unless `web`, `api` and `agent` all report healthy and
prints the last logs on failure.

## Later

- Redis: add the service and wire sessions/cache, then add `redis-exporter`.
- Monitoring: run Prometheus, Grafana, Loki, Tempo and Alertmanager from
  `infra/`, scrape the host and containers, ship logs and traces.
- Backups: SQLite and `mira-data` volume snapshots.
- Registry: switch host builds to GHCR if the VPS build time becomes a problem.
