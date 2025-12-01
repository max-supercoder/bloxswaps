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
  default     = "10.0.0.0/16"
}

variable "availability_zones" {
  description = "List of availability zones to deploy into"
  type        = list(string)
  default     = ["us-east-2a", "us-east-2b"]
}

variable "private_subnets" {
  description = "List of private subnet CIDR blocks"
  type        = list(string)
  default     = ["10.0.0.0/18", "10.0.64.0/18"]
}

variable "public_subnets" {
  description = "List of public subnet CIDR blocks"
  type        = list(string)
  default     = ["10.0.128.0/18", "10.0.192.0/18"]
}

variable "certificate_arn" {
  description = "SSL certificate ARN for API instance"
  type        = string
}

variable "ssh_key_name" {
  description = "The name of the AWS Key Pair to use for SSH access"
  type        = string
}
