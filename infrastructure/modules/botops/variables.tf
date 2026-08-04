variable "environment" {
  description = "The deployment environment"
  type        = string
}

variable "vpc_id" {
  description = "The VPC ID that the resources are contained within"
  type        = string
}

variable "cluster_arn" {
  description = "The ECS Cluster ARN"
  type        = string
}

variable "private_subnets" {
  description = "The private subnets to place botops in"
  type        = list(string)
}

variable "public_subnets" {
  description = "List of public subnets for the ALB"
  type        = list(string)
}

variable "certificate_arn" {
  description = "SSL certificate ARN for botops ALB"
  type        = string
}

variable "region" {
  description = "The region whose ALB signing keys the console verifies assertions against"
  type        = string
  default     = "us-east-2"
}

variable "domain_name" {
  description = "The hostname botops is served on, which fixes the Cognito callback URL"
  type        = string
  default     = "botops.bloxswaps.com"
}

variable "saml_metadata_url" {
  description = "SAML metadata URL of the IAM Identity Center application that federates operators in"
  type        = string
  # Empty until the Identity Center application exists, which needs this pool's ACS URL first
  default     = ""
}

variable "container_image" {
  description = "Built image URI for botops container"
  type        = string
  # Placeholder image for first run
  default = "public.ecr.aws/nginx/nginx:latest"
}

variable "port" {
  description = "Port to run the service on"
  type        = number
  default     = 3000
}

variable "redis_url" {
  description = "The Redis connection URL"
  type        = string
}

variable "proxy_secret_arn" {
  description = "The proxy secret ARN"
  type        = string
}

variable "bot_api_secret_arn" {
  description = "The bot API secret ARN, which holds the admin key the bot gateway checks"
  type        = string
}

variable "proxy_url" {
  description = "The URL of the proxy service"
  type        = string
  default     = "https://proxy.bloxswaps.com"
}

variable "bot_socketio_url" {
  description = "The URL of the bot service admin Socket.IO gateway"
  type        = string
  default     = "https://botsapi.bloxswaps.com"
}

variable "cpu" {
  description = "Task-level CPU units for the botops service"
  type        = number
  default     = 512
}

variable "memory" {
  description = "Task-level memory (MiB) for the botops service"
  type        = number
  default     = 1024
}

variable "identity_store_id" {
  description = "Identity Center identity store holding the operator groups"
  type        = string
}

variable "identity_center_region" {
  description = "Region the Identity Center instance lives in, which is not the region everything else runs in"
  type        = string
  default     = "eu-west-2"
}
