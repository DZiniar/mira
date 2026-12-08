# Policy for the External Secrets Operator token/approle in OpenBao.
#
# Apply once after OpenBao is initialised (see infra/k8s/README.md):
#
#   kubectl -n mira exec -it openbao-0 -- \
#     env BAO_TOKEN="$ROOT_TOKEN" bao policy write eso-read - < this-file
#   kubectl -n mira exec -it openbao-0 -- \
#     env BAO_TOKEN="$ROOT_TOKEN" bao auth enable approle
#   kubectl -n mira exec -it openbao-0 -- \
#     env BAO_TOKEN="$ROOT_TOKEN" bao write auth/approle/role/eso \
#       token_policies=eso-read token_ttl=1h token_max_ttl=4h secret_id_ttl=0
#
# Then read the role ID (safe to commit) and generate a secret ID (never
# commit it):
#
#   bao read -field=role_id auth/approle/role/eso/role-id
#   bao write -f -field=secret_id auth/approle/role/eso/secret-id
#
# Put the role ID into infra/k8s/secrets/clustersecretstore.yaml and the
# secret ID into the `openbao-approle` Secret in the mira namespace.

path "secret/data/mira" {
  capabilities = ["read"]
}

# ESO reads the KV metadata to resolve the v2 path.
path "secret/metadata/mira" {
  capabilities = ["read"]
}
