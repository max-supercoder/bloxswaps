variable "environment" {
  description = "The deployment environment"
  type        = string
}

variable "vpc_id" {
  description = "The VPC to place the DB in"
  type        = string
}

variable "private_subnets" {
  description = "The private subnets to place the DB in"
  type        = list(string)
}

variable "api_sg_id" {
  description = "The security group ID for the API service"
  type        = string
}

variable "vpn_sg_id" {
  description = "The security group ID for the VPN"
  type        = string
}

variable "db_name" {
  description = "The default DB database name"
  type        = string
  default     = "bloxswaps"
}

variable "instance_class" {
  description = "The instance class of the DB"
  type        = string
  default     = "db.t4g.micro"
}

variable "db_username" {
  description = "The DB admin user username"
  type        = string
  default     = "postgres"
}

variable "grafana_sg_id" {
  description = "Managed Grafana Security Group ID (null to skip the Grafana ingress rule)"
  type        = string
  default     = null
}

variable "bot_api_sg_id" {
  description = "The security group ID for the bot API service"
  type        = string
}

variable "botops_sg_id" {
  description = "The botops service Security Group ID"
  type        = string
  default     = null
}

variable "enable_botops" {
  description = "Whether this environment runs botops, which decides if the botops ingress rule exists"
  type        = bool
  default     = false
}

variable "cms_sg_id" {
  description = "The CMS service Security Group ID"
  type        = string
  default     = null
}

variable "enable_cms" {
  description = "Whether this environment runs the CMS, which decides if the CMS ingress rule exists"
  type        = bool
  default     = false
}
