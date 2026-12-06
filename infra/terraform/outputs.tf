output "app_url" {
  description = "Public URL of the application."
  value       = "https://${var.app_hostname}.${var.zone_name}"
}

output "dns_record" {
  description = "Cloudflare record that points at the VPS."
  value       = "${var.app_hostname}.${var.zone_name}"
}
