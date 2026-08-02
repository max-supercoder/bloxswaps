variable "environment" {
  description = "The deployment environment"
  type        = string
}

variable "vpc_id" {
  description = "The VPC ID that the API is contained within"
  type        = string
}

variable "cluster_arn" {
  description = "The ECS Cluster ARN"
  type        = string
}

variable "db_secret_arn" {
  description = "Secret ARN for DB"
  type        = string
}

variable "api_port" {
  description = "The port for the API to run from"
  type        = number
  default     = 3000
}

variable "public_subnets" {
  description = "List of public subnets"
  type        = list(string)
}

variable "certificate_arn" {
  description = "SSL certificate ARN for API instance"
  type        = string
}

variable "internal" {
  description = "Make the ALB internal (VPN/VPC-only, in private subnets) instead of internet-facing"
  type        = bool
  default     = false
}

variable "private_subnets" {
  description = "The private subnets to place the DB in"
  type        = list(string)
}

variable "container_image" {
  description = "Built image URI for API container"
  type        = string
  # Placeholder image for first run
  default = "public.ecr.aws/nginx/nginx:latest"
}

variable "db_address" {
  description = "The hostname of the RDS isntance (no port)"
  type        = string
}

variable "db_port" {
  description = "The listening port"
  type        = string
}

variable "db_name" {
  description = "The name of the database"
  type        = string
}

variable "db_engine" {
  description = "The engine of the database"
  type        = string
}

variable "proxy_secret_arn" {
  description = "The proxy secret ARN"
  type        = string
}

variable "redis_url" {
  description = "The Redis connection URL"
  type        = string
}

# Sizing defaults are the small (staging) values; production overrides them.
variable "cpu" {
  description = "Task-level CPU units for the API service"
  type        = number
  default     = 256
}

variable "memory" {
  description = "Task-level memory (MiB) for the API service"
  type        = number
  default     = 512
}

variable "desired_count" {
  description = "Desired number of API tasks"
  type        = number
  default     = 1
}

variable "autoscaling_min_capacity" {
  description = "Minimum number of API tasks"
  type        = number
  default     = 1
}

variable "autoscaling_max_capacity" {
  description = "Maximum number of API tasks"
  type        = number
  default     = 2
}
