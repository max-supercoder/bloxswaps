variable "region" {
  description = "AWS region to place resources in"
  type        = string
  default     = "us-east-2"
}

variable "environment" {
  description = "The deployment environment"
  type        = string
  default     = "staging"
}

variable "vpc_cidr" {
  description = "The CIDR block for the VPC (e.g. 10.0.0.0/16)"
  type        = string
  default     = "10.1.0.0/16"
}

variable "availability_zones" {
  description = "List of availability zones to deploy into"
  type        = list(string)
  default     = ["us-east-2a", "us-east-2b"]
}

variable "private_subnets" {
  description = "List of private subnet CIDR blocks"
  type        = list(string)
  default     = ["10.1.0.0/18", "10.1.64.0/18"]
}

variable "public_subnets" {
  description = "List of public subnet CIDR blocks"
  type        = list(string)
  default     = ["10.1.128.0/18", "10.1.192.0/18"]
}

variable "certificate_arn" {
  description = "SSL certificate ARN for API instance"
  type        = string
  default     = "arn:aws:acm:us-east-2:225135750159:certificate/939f5dea-1f95-4f04-9669-c5d877dba62b"
}

variable "ssh_key_name" {
  description = "The name of the AWS Key Pair to use for SSH access"
  type        = string
  default     = "bloxswaps-staging-vpn-server-key-pair"
}

variable "proxy_username_base" {
  description = "Proxy username base"
  type        = string
}

variable "proxy_password" {
  description = "Proxy username password"
  type        = string
}
