variable "kubeconfig_path" {
  description = "Path to the kubeconfig used for the cluster."
  type        = string
  default     = "~/.kube/config"
}

variable "kube_context" {
  description = "Kubeconfig context to use."
  type        = string
  default     = "default"
}

variable "namespace" {
  description = "Namespace for Mira workloads."
  type        = string
  default     = "mira"
}
