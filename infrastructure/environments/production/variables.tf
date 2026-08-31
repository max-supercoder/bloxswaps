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
  description = "SSL wildcard certificate ARN"
  type        = string
  default     = "arn:aws:acm:us-east-2:225135750159:certificate/51835260-579e-4e89-8a77-17cbf04a1ffb"
}

variable "ssh_key_name" {
  description = "The name of the AWS Key Pair to use for SSH access"
  type        = string
  default     = "bloxswaps-production-vpn-server-key-pair"
}

# Empty on the first apply: the Identity Center application needs the Cognito ACS URL, which does
# not exist until that apply has run. Set it and apply again to switch federation on.
variable "botops_saml_metadata_url" {
  description = "SAML metadata URL of the IAM Identity Center application that federates operators into botops"
  type        = string
  default     = "https://portal.sso.eu-west-2.amazonaws.com/saml/metadata/MjI1MTM1NzUwMTU5X2lucy03NTM1YmZmZDU5ZTU0MzMw"
}

variable "cms_container_image" {
  description = "ECR image the CMS service runs. The deploy workflow replaces this per release; terraform only seeds the first task definition"
  type        = string
  # Seeded rather than prompted: `terraform plan -input=false` in CI fails outright on a variable
  # with no value, and the first real deploy replaces this anyway.
  default = "225135750159.dkr.ecr.us-east-2.amazonaws.com/bloxswaps-cms:production"
}

# Still empty because production has no Identity Center application yet: it needs the Cognito ACS
# URL, which does not exist until the first apply has run. Set the real value HERE once it does,
# not on the command line — an empty string means count = 0, which deletes the federation and locks
# every editor out. Staging learned that the hard way on 2026-08-31.
variable "cms_saml_metadata_url" {
  description = "SAML metadata URL of the IAM Identity Center application that federates editors into the CMS"
  type        = string
  default     = ""
}

variable "cms_domain_name" {
  description = "The hostname the CMS is served on, which fixes the Cognito callback URL"
  type        = string
  default     = "cms.bloxswaps.com"
}

variable "cms_s3_bucket" {
  description = "Bucket editor image uploads are written to, under a cms/ prefix"
  type        = string
  default     = "bloxswaps-blog-assets"
}

variable "cms_s3_public_url" {
  description = "Public base URL those uploads are served from"
  type        = string
  default     = "https://bloxswaps-blog-assets.s3.us-east-2.amazonaws.com"
}

variable "cms_web_app_url" {
  description = "Public site base URL, called to purge its cache on publish"
  type        = string
  default     = ""
}
