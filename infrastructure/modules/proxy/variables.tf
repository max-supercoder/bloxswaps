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
  description = "The private subnets to place the proxy in"
  type        = list(string)
}

variable "public_subnets" {
  description = "List of public subnets for the ALB"
  type        = list(string)
}

variable "certificate_arn" {
  description = "SSL certificate ARN for proxy ALB"
  type        = string
}

variable "container_image" {
  description = "Built image URI for proxy container"
  type        = string
  # Placeholder image for first run
  default = "public.ecr.aws/nginx/nginx:latest"
}

variable "port" {
  description = "Port to run the service on"
  type        = number
  default     = 80
}

variable "proxy_refresh_interval" {
  description = "How often to refresh proxies in milliseconds"
  type        = number
  default     = 300000
}

variable "proxy_country" {
  description = "Default country code for proxy selection"
  type        = string
  default     = "CA"
}

variable "timeout" {
  description = "HTTP request timeout in milliseconds"
  type        = number
  default     = 120000
}

variable "retries" {
  description = "Maximum retry attempts for proxy requests"
  type        = number
  default     = 10
}

variable "zenrows_host" {
  description = "ZenRows proxy host address"
  type        = string
  default     = "superproxy.zenrows.com"
}

variable "zenrows_port" {
  description = "ZenRows proxy port"
  type        = number
  default     = 1337
}

variable "cpu" {
  description = "Task-level CPU units for the API service"
  type        = number
  default     = 256
}

variable "memory" {
  description = "Task-level memory (MiB) for the API service"
  type        = number
  default     = 1024
}