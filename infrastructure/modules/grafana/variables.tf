variable "environment" {
  description = "The deployment environment"
  type        = string
}

variable "vpc_id" {
  description = "The VPC that the resources the Grafana will access exist in"
  type        = string
}

variable "private_subnets" {
  description = "The private subnets to place the Grafana instance in"
  type        = list(string)
}

variable "private_subnet_cidr_blocks" {
  description = "The private subnet CIDR blocks to allow outbound requests to"
  type        = list(string)
}
