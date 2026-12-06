# Policy for the deploy token used by scripts/deploy.sh. It may only read and
# update the single KV v2 entry that holds Mira's environment.
path "secret/data/mira" {
  capabilities = ["create", "update", "patch", "read"]
}

path "secret/metadata/mira" {
  capabilities = ["read"]
}
