variable "environment" {
  description = "The deployment environment"
  type        = string
}

variable "vpc_id" {
  description = "The VPC ID that the bot API is contained within"
  type        = string
}

variable "vpn_sg_id" {
  description = "The Security Group ID of the VPN server"
  type        = string
}

variable "cluster_arn" {
  description = "The ECS Cluster ARN"
  type        = string
}

variable "service_discovery_namespace_id" {
  description = "The Cloud Map namespace ID for service discovery"
  type        = string
}

variable "private_subnets" {
  description = "The private subnets to place the bot API in"
  type        = list(string)
}

variable "port" {
  description = "Port to run the service on"
  type        = number
  default     = 80
}

variable "container_image" {
  description = "Built image URI for bot API container"
  type        = string
  default     = "public.ecr.aws/nginx/nginx:latest"
}

variable "db_secret_arn" {
  description = "Secret ARN for DB credentials"
  type        = string
}

variable "db_address" {
  description = "The hostname of the RDS instance"
  type        = string
}

variable "db_port" {
  description = "The listening port of the database"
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

variable "proxy_url" {
  description = "The URL of the proxy service"
  type        = string
  default     = "https://proxy.bloxswaps.com"
}

variable "proxy_enabled" {
  description = "Whether to enable the proxy for Roblox API requests"
  type        = bool
  default     = true
}

variable "bot_ws_path" {
  description = "WebSocket path that Lua bots connect to"
  type        = string
  default     = "/bot"
}
