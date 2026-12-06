# Single-node OpenBao for the local infra stack. Same Raft setup as the VPS
# deployment; see ../../deploy/openbao.hcl for the production copy.
ui = true
disable_mlock = true

api_addr     = "http://127.0.0.1:8200"
cluster_addr = "http://127.0.0.1:8201"

storage "raft" {
  path    = "/openbao/file"
  node_id = "mira-local"
}

listener "tcp" {
  address         = "0.0.0.0:8200"
  cluster_address = "0.0.0.0:8201"
  tls_disable     = true
}
