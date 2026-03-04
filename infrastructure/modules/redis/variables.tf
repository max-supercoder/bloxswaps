variable "environment" {
  description = "The deployment environment"
  type        = string
}

variable "vpc_id" {
  description = "The VPC to place the Redis instance in"
  type        = string
}

variable "private_subnets" {
  description = "The private subnets for the ElastiCache subnet group"
  type        = list(string)
}

variable "client_sg_ids" {
  description = "Security group IDs allowed to connect to Redis"
  type        = list(string)
}

variable "node_type" {
  description = "The ElastiCache node type"
  type        = string
  default     = "cache.t3.micro"
}
