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
  description = "Subnets for the Fargate tasks. Private by design — only the load balancer reaches them"
  type        = list(string)
}

variable "public_subnets" {
  description = "Subnets for the load balancer"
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

variable "certificate_arn" {
  description = "ACM certificate for the HTTPS listener"
  type        = string
}

variable "domain_name" {
  description = "The hostname the CMS is served on, which fixes the Cognito callback URL"
  type        = string
  default     = "cms.bloxswaps.com"
}

variable "saml_metadata_url" {
  description = "SAML metadata URL of the IAM Identity Center application that federates editors into the CMS. Empty on the first apply — the Identity Center application needs the Cognito ACS URL, which does not exist until that apply has run"
  type        = string
  default     = ""
}

variable "port" {
  description = "Port the CMS listens on, reached from the load balancer"
  type        = number
  default     = 3002
}

variable "cpu" {
  description = "Fargate CPU units"
  type        = number
  default     = 512
}

variable "memory" {
  description = "Fargate memory in MiB"
  type        = number
  default     = 1024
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
  description = "Public base URL the uploaded images are served from"
  type        = string
}

# The CMS reads its credentials from the RDS managed secret at every task start rather than from a
# copied connection string. That secret rotates on a schedule, and a copy goes stale the moment it
# does — see apps/cms/entrypoint.sh.
variable "db_secret_arn" {
  description = "ARN of the RDS managed master secret"
  type        = string
}

variable "db_address" {
  description = "Database endpoint"
  type        = string
}

variable "db_port" {
  description = "Database port"
  type        = number
}

variable "db_name" {
  description = "The CMS logical database, which is not the one the API uses"
  type        = string
  default     = "bloxswaps_cms"
}
