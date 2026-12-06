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

State is local and git-ignored. For shared or CI runs, add a remote backend
before the first apply so state is not lost.

CI runs `terraform fmt -check`, `init -backend=false` and `validate`; it does not
apply, because that needs the Cloudflare token and remote state.
