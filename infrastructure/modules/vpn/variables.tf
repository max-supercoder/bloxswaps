variable "environment" {
  description = "The deployment environment"
  type        = string
}

variable "vpc_id" {
  description = "The ID of the VPC"
  type        = string
}

variable "public_subnet" {
  description = "The ID of the Public Subnet to launch the VPN in"
  type        = string
}

# Create this key pair manually in console to avoid writing to state file
variable "ssh_key_name" {
  description = "The name of the AWS Key Pair to use for SSH access"
  type        = string
}

variable "allowed_ssh_cidr" {
  description = "CIDR block allowed to SSH into the VPN"
  type        = string
  default     = "0.0.0.0/0"
}

variable "vpc_cidr" {
  description = "The CIDR block of the VPC, used to derive the AWS DNS resolver address"
  type        = string
}
