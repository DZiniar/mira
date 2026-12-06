variable "cloudflare_zone_id" {
  description = "Cloudflare zone id for the domain (dziniar.dev)."
  type        = string
}

variable "zone_name" {
  description = "Apex domain; used only for the output URL."
  type        = string
  default     = "dziniar.dev"
}

variable "app_hostname" {
  description = "Record name under the zone, without the apex."
  type        = string
  default     = "mira"
}

variable "vps_ipv4" {
  description = "Public IPv4 address of the Mira VPS."
  type        = string

  validation {
    condition     = can(regex("^([0-9]{1,3}\\.){3}[0-9]{1,3}$", var.vps_ipv4))
    error_message = "vps_ipv4 must be an IPv4 address."
  }
}

variable "dns_ttl" {
  description = "Record TTL in seconds; 1 means automatic."
  type        = number
  default     = 1
}

variable "proxied" {
  description = "Route the record through Cloudflare."
  type        = bool
  default     = true
}
