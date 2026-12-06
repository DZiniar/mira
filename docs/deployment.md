# Deploying Mira on the VPS

Mira runs as three Docker Compose services on one host behind the shared host
Caddy, the same pattern as Rig:

- `web` — nginx with the built frontend, also proxies `/api` to `api`
- `api` — Hono on Node, SQLite and uploads on a named volume
- `agent` — FastAPI + LangGraph on Python

Only `web` is published, on `127.0.0.1:18083`. Caddy terminates TLS and proxies
`mira.dziniar.dev` to it. Redis and the monitoring stack are not part of this
compose file yet; their skeleton lives in [`infra/`](../infra/).

## Pipeline

1. Push to `main` runs [CI](../.github/workflows/ci.yml).
2. When CI succeeds, [Deploy](../.github/workflows/deploy.yml) opens an SSH
   session to the host.
3. The host fetches and resets its checkout to the exact commit CI passed.
4. [scripts/deploy.sh](../scripts/deploy.sh) creates `.env` on first run,
   installs the Caddy site when possible, builds the images, starts the services
   and waits for all three health checks.

`Deploy` can also be dispatched by hand from the Actions tab. It applies the
Terraform DNS record first, then deploys the application.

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
```

The first deploy creates `.env` from
[`deploy/env.production.example`](../deploy/env.production.example) and fills
`BETTER_AUTH_SECRET` and `AGENT_SERVICE_TOKEN` with random values. It never
overwrites an existing `.env`. After the first run, add `OPENCODE_API_KEY` on
the host for live model replies; without it chat uses the mock.

Required values:

| Variable | Value |
| --- | --- |
| `PUBLIC_APP_URL` | `https://mira.dziniar.dev` (read by compose) |
| `BETTER_AUTH_SECRET` | generated on first deploy |
| `AGENT_SERVICE_TOKEN` | generated on first deploy |
| `OPENCODE_API_KEY` | OpenCode Go key, added by hand |
| `DEMO_ACCESS` | `false`; `true` only if the shared demo account is intended |

`BETTER_AUTH_URL` and `APP_ORIGINS` are set from `PUBLIC_APP_URL` by compose;
`.env` values are overridden there.

The API container runs migrations and seeds the three demo databases on first
start. SQLite, uploads and demo databases share the `mira-data` volume.

Caddy: the deploy script installs `deploy/Caddyfile` as
`/etc/caddy/apps/mira.caddy`, validates the full config and reloads Caddy when
the file changed. This needs passwordless sudo for the deploy user; without it
the step is skipped with a warning. Install it once by hand if needed:

```sh
sudo cp deploy/Caddyfile /etc/caddy/apps/mira.caddy
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

Public `443` on this host belongs to HAProxy, so the site listens on
`127.0.0.1:8443` with the proxy protocol and `tls { issuer acme }`, like
`rig.dziniar.dev`. Add the SNI route once in `/etc/haproxy/haproxy.cfg`:

```
use_backend caddy_site if { req.ssl_sni -i mira.dziniar.dev }
```

Then `sudo haproxy -c -f /etc/haproxy/haproxy.cfg && sudo systemctl reload haproxy`.

Point a DNS `A`/`AAAA` record for `mira.dziniar.dev` at the host through
Terraform (see below). To use another domain, set `MIRA_DOMAIN` for Caddy and
`PUBLIC_APP_URL` for compose.

Firewall: keep `18083` on loopback only; open `80` and `443` for HAProxy/Caddy.

## Terraform and DNS

[`infra/terraform`](../infra/terraform) declares the Cloudflare `A` record for
`mira.dziniar.dev`. The Deploy workflow applies it before the app containers:

1. finds the zone by name (or uses `CLOUDFLARE_ZONE_ID`),
2. imports the existing record if there is one,
3. plans and applies.

State is not persisted between runners, so the import step makes every run
idempotent. Add a remote backend before the config grows beyond one record.

GitHub configuration for this job:

| Name | Kind | Value |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | secret | token with Zone Read + DNS Edit |
| `CLOUDFLARE_ZONE_ID` | secret, optional | skips the zone lookup |
| `VPS_IPV4` | variable | public IPv4 of the VPS |

To apply from a laptop instead:

```sh
cd infra/terraform
cp terraform.tfvars.example terraform.tfvars   # zone id and VPS IPv4
export CLOUDFLARE_API_TOKEN=...                # Zone Read + DNS Edit
terraform init
terraform apply
```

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
