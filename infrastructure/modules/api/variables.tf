variable "environment" {
  description = "The deployment environment"
  type        = string
}

variable "vpc_id" {
  description = "The VPC ID that the API is contained within"
  type        = string
}

variable "db_secret_arn" {
  description = "Secret ARN for DB"
  type        = string
}

variable "api_port" {
  description = "The port for the API to run from"
  type        = string
  default     = "3000"
}
