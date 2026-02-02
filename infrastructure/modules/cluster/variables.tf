variable "environment" {
  description = "The deployment environment"
  type        = string
}

variable "region" {
  description = "AWS region to place resources in"
  type        = string
  default     = "us-east-2"
}

variable "vpc_id" {
  description = "The VPC ID that the cluster is contained within"
  type        = string
}

