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

variable "port" {
  description = "Port to run the service on"
  type        = number
  default     = 80
}
