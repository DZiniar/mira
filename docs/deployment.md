# Deploying Mira on the VPS

Mira runs as three Docker Compose services on one host behind the shared host
Caddy, the same pattern as Rig:

- `web` — nginx with the built frontend, also proxies `/api` to `api`
- `api` — Hono on Node, SQLite and uploads on a named volume
- `agent` — FastAPI + LangGraph on Python

A fourth service, `openbao`, stores the app secrets and is published on
`127.0.0.1:18200` only. Only `web` serves the site, on `127.0.0.1:18083`. Caddy
terminates TLS and proxies `mira.dziniar.dev` to it. Redis and the monitoring
stack are not part of this compose file yet; their skeleton lives in
[`infra/`](../infra/).

## Pipeline

1. Push to `main` runs [CI](../.github/workflows/ci.yml).
2. When CI succeeds, [Deploy](../.github/workflows/deploy.yml) opens an SSH
   session to the host.
3. The host fetches and resets its checkout to the exact commit CI passed.
4. [scripts/deploy.sh](../scripts/deploy.sh) starts OpenBao, unseals it and
   renders `.env` from `secret/mira`, installs the Caddy site when possible,
   builds the images, starts the services and waits for the health checks.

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

### Secrets in OpenBao

Secrets are stored in [OpenBao](https://openbao.org/) 2.7, an MPL-2.0 fork of
Vault, so there is no Vault licence involved. `docker-compose.yml` runs it with
Raft storage in the `openbao-data` volume and publishes the API on
`127.0.0.1:18200` only.

`scripts/deploy.sh` does the whole bootstrap without manual steps:

1. starts `openbao` and waits for the API,
2. initialises the store on first run (`1` key share, `1` threshold) and keeps
   the unseal key and root token in `.openbao/init.json`,
3. unseals the store whenever it is sealed (for example after a host reboot),
4. enables KV v2 at `secret/`, writes the `mira-deploy` policy from
   [`deploy/openbao-policy.hcl`](../deploy/openbao-policy.hcl) and stores a
   scoped token in `.openbao/deploy-token`,
5. on the first run imports the existing `.env` into `secret/mira`,
6. renders `.env` from [`deploy/env.production.example`](../deploy/env.production.example)
   plus `secret/mira` before building.

OpenBao is the source of truth after the first deploy. Editing `.env` by hand is
pointless: the next deploy overwrites it. Change a secret and redeploy:

```sh
cd ~/mira
docker compose exec openbao \
  env BAO_TOKEN="$(cat .openbao/deploy-token)" \
  bao kv patch secret/mira OPENCODE_API_KEY=...
bash scripts/deploy.sh
```

Without `OPENCODE_API_KEY` chat uses the mock instead of the model. Other useful
commands:

```sh
# Read the current entry (prints secrets).
docker compose exec openbao \
  env BAO_TOKEN="$(cat .openbao/deploy-token)" bao kv get secret/mira

# Any key not in the template is appended to .env on the next render.
docker compose exec openbao \
  env BAO_TOKEN="$(cat .openbao/deploy-token)" bao kv patch secret/mira NEW_KEY=value
```

Keep `.openbao/` private (`chmod 700`; the script does this). Back it up together
with the volume: without the unseal key the store cannot be opened, and without
the volume the key is useless. To inspect the UI, tunnel the loopback port:

```sh
ssh -L 18200:127.0.0.1:18200 vps
# http://127.0.0.1:18200/ui, log in with the root token from .openbao/init.json
```

This is single-node OpenBao with the unseal key on the same host: it removes
secrets from `.env` and git, centralises them, and gives you audit and rotation
options, but a host compromise still exposes them. For stronger guarantees use
a KMS auto-unseal and Raft storage. Deployments that should not use OpenBao can
set `MIRA_SECRETS_BACKEND=env` and keep the old `.env` flow.

`BETTER_AUTH_SECRET` and `AGENT_SERVICE_TOKEN` are generated on the very first
run, imported into OpenBao and never printed. Required values:

| Variable | Value |
| --- | --- |
| `PUBLIC_APP_URL` | `https://mira.dziniar.dev` (read by compose) |
| `BETTER_AUTH_SECRET` | generated on first deploy, stored in OpenBao |
| `AGENT_SERVICE_TOKEN` | generated on first deploy, stored in OpenBao |
| `OPENCODE_API_KEY` | OpenCode Go key, added to OpenBao by hand |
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

## Kubernetes (alternative path)

Compose stays the production path. In parallel the app is described in
`infra/k8s` (kustomize) and rolled out by ArgoCD; the platform lives in
`infra/platform` and `infra/argocd/apps`. Nothing there is applied to the VPS.
Images are built by `.github/workflows/images.yml` into
`ghcr.io/dziniar/mira-{web,api,agent}`; the tag is set in
`infra/k8s/components/tag/kustomization.yaml`.

Secrets: OpenBao (in cluster) -> External Secrets Operator -> Secret
`mira-env`, consumed by api and agent via `envFrom`. Non-secret values live in
ConfigMap `mira-config`. Cutover, data copy and rollback are in
`infra/k8s/README.md`.

## Checks

```sh
docker compose ps
docker compose exec openbao env BAO_TOKEN="$(cat .openbao/deploy-token)" bao status
curl -fsS https://mira.dziniar.dev/healthz
curl -fsS https://mira.dziniar.dev/api/health
```

The deploy script fails unless `openbao`, `web`, `api` and `agent` are healthy
and prints the last logs on failure.

## Later

- Redis: wire sessions/cache to the local stack, then add `redis-exporter`.
- Monitoring: the stack in `infra/` is ready locally (exporters, dashboards,
  alerts, log shipping); it still runs next to the app, not on the VPS.
- Backups: SQLite, `mira-data` and `openbao-data` volume snapshots; keep
  `.openbao/` (unseal key and tokens) in the same offline backup set.
- Registry: `images.yml` builds to GHCR, but production still builds on the
  host; switch the deploy once the k8s path is chosen.
