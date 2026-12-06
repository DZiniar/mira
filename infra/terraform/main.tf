# Current infrastructure: the Mira hostname points at the existing VPS through
# Cloudflare. The VPS itself (Docker, Caddy) is managed by Ansible/Compose, not
# Terraform; only the DNS record is declared here.

resource "cloudflare_dns_record" "app" {
  zone_id = var.cloudflare_zone_id
  name    = var.app_hostname
  type    = "A"
  content = var.vps_ipv4
  ttl     = var.dns_ttl
  proxied = var.proxied
  comment = "Mira app, managed by Terraform"
}
