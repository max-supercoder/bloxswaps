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

variable "api_sg_id" {
  description = "API security group ID"
  type        = string
}

variable "vpn_sg_id" {
  description = "VPN security group ID"
  type        = string
}

variable "private_subnets" {
  description = "The private subnets to place the DB in"
  type        = list(string)
}

variable "service_discovery_namespace_id" {
  description = "Service discovery namespace ID"
  type        = string
}

variable "container_image" {
  description = "Built image URI for API container"
  type        = string
  # Placeholder image for first run
  default = "public.ecr.aws/nginx/nginx:latest"
}

variable "proxy_port" {
  description = "The port of the proxy"
  type        = number
  default     = 80
}

variable "proxy_host" {
  description = "The hostname of the proxy"
  type        = string
  default     = "p.webshare.io"
}

variable "proxy_country" {
  description = "The proxy country"
  type        = string
  default     = "eg"
}

variable "proxy_username_base" {
  description = "Webshare username base"
  type        = string
}

variable "proxy_password" {
  description = "Webshare proxy password"
  type        = string
}

variable "port" {
  description = "Port to run the service on"
  type        = number
  default     = 3000
}
