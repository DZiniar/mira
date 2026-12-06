# Single-node OpenBao (MPL-2.0, a drop-in Vault fork) for Mira.
#
# The server runs in Docker on the shared VPS. The API is published on
# 127.0.0.1:18200 only, so TLS is terminated by the host rule that reaches it
# (SSH tunnel or a local reverse proxy); plain HTTP never leaves loopback.
#
# Integrated storage (Raft) needs cluster_addr even with one node. The cluster
# port stays inside the container network and is not published.
ui = true
disable_mlock = true

api_addr     = "http://127.0.0.1:8200"
cluster_addr = "http://127.0.0.1:8201"

storage "raft" {
  path    = "/openbao/file"
  node_id = "mira-1"
}

listener "tcp" {
  address         = "0.0.0.0:8200"
  cluster_address = "0.0.0.0:8201"
  tls_disable     = true
}
