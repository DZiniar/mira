locals {
  namespace = var.namespace
}

# Cluster resources and Helm releases go here once the stack is defined.
# ArgoCD owns application manifests in `infra/k8s`; Terraform is for bootstrap
# pieces such as namespaces, storage classes or the ArgoCD installation itself.
