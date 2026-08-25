variable "environment" {
  description = "Deployment environment name"
  type        = string
}

variable "vpc_id" {
  description = "The VPC the service lives in"
  type        = string
}

variable "cluster_arn" {
  description = "The ECS cluster to run the service on"
  type        = string
}

variable "private_subnets" {
  description = "Subnets for the Fargate tasks. Private by design — the tunnel dials out, nothing dials in"
  type        = list(string)
}

variable "region" {
  description = "Region the service runs in"
  type        = string
}

variable "container_image" {
  description = "ECR image URI the service runs"
  type        = string
}

variable "cloudflared_image" {
  description = "The tunnel sidecar image. Pinned rather than :latest so a task restart cannot change it underneath the service"
  type        = string
  default     = "cloudflare/cloudflared:2025.8.1"
}

variable "port" {
  description = "Port the CMS listens on. Reached only over the task loopback, by the sidecar"
  type        = number
  default     = 3002
}

variable "cpu" {
  description = "Fargate CPU units, shared by both containers"
  type        = number
  default     = 512
}

variable "memory" {
  description = "Fargate memory in MiB, shared by both containers"
  type        = number
  default     = 1024
}

variable "auth_jwks_url" {
  description = "Cloudflare Access signing keys, https://<team>.cloudflareaccess.com/cdn-cgi/access/certs"
  type        = string
}

variable "auth_audience" {
  description = "The Access application's AUD tag. Every application in a team is signed by the same key, so this is the only thing scoping a token to the CMS"
  type        = string
}

variable "web_app_url" {
  description = "Public site base URL, called to purge its cache on publish"
  type        = string
  default     = ""
}

variable "s3_bucket" {
  description = "Bucket editor image uploads are written to"
  type        = string
}

variable "s3_public_url" {
  description = "Public base URL those uploads are served from"
  type        = string
}
