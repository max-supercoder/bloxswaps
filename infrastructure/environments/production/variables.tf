variable "region" {
  description = "AWS region to place resources in"
  type        = string
  default     = "us-east-2"
}

variable "environment" {
  description = "The deployment environment"
  type        = string
  default     = "production"
}

variable "vpc_cidr" {
  description = "The CIDR block for the VPC (e.g. 10.0.0.0/16)"
  type        = string
  default     = "10.2.0.0/16"
}

variable "availability_zones" {
  description = "List of availability zones to deploy into"
  type        = list(string)
  default     = ["us-east-2a", "us-east-2b"]
}

variable "private_subnets" {
  description = "List of private subnet CIDR blocks"
  type        = list(string)
  default     = ["10.2.0.0/18", "10.2.64.0/18"]
}

variable "public_subnets" {
  description = "List of public subnet CIDR blocks"
  type        = list(string)
  default     = ["10.2.128.0/18", "10.2.192.0/18"]
}

variable "certificate_arn" {
  description = "SSL certificate ARN for API instance"
  type        = string
  default     = "arn:aws:acm:us-east-2:225135750159:certificate/4ecb7aa7-27fb-4231-bd6c-dcfece2be729"
}

variable "ssh_key_name" {
  description = "The name of the AWS Key Pair to use for SSH access"
  type        = string
  default     = "bloxswaps-production-vpn-server-key-pair"
}
