# Terraform for the current Mira infrastructure

Terraform owns one thing today: the Cloudflare `A` record that points
`mira.dziniar.dev` at the VPS. Docker, Compose and Caddy on the host are managed
by `scripts/deploy.sh`; k3s resources come later.

```sh
cp terraform.tfvars.example terraform.tfvars   # zone id and VPS IPv4
export CLOUDFLARE_API_TOKEN=...                # Zone.DNS Edit
terraform init
terraform plan
terraform apply
```

State is local and git-ignored. The Deploy workflow does not keep state between
runs: it imports the existing record first, then plans and applies, so every run
is idempotent. Add a remote backend before this config grows beyond one record.

CI runs `terraform fmt -check`, `init -backend=false` and `validate`; the Deploy
workflow applies with `CLOUDFLARE_API_TOKEN` (Zone Read + DNS Edit) and the
`VPS_IPV4` repository variable.
