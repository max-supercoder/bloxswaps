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

variable "ssh_key_name" {
  description = "The name of the AWS Key Pair to use for SSH access"
  type        = string
  default     = "bloxswaps-staging-vpn-server-key-pair"
}

variable "cms_container_image" {
  description = "ECR image the CMS service runs. The deploy workflow replaces this per release; terraform only seeds the first task definition"
  type        = string
  # Defaulted so an apply is never interactive. The tag is stable and only the digest moves per
  # release, and `terraform plan -input=false` in CI fails outright on a variable with no value.
  default = "225135750159.dkr.ecr.us-east-2.amazonaws.com/bloxswaps-cms:integration"
}

# Empty only on the very first apply: the Identity Center application needs the Cognito ACS URL,
# which does not exist until that apply has run. Now that it does, the real value lives here rather
# than on somebody’s command line — empty means count = 0, which silently deletes the federation and
# locks every editor out. Not a hypothetical: a plan proposed exactly that on 2026-08-31.
variable "cms_saml_metadata_url" {
  description = "SAML metadata URL of the IAM Identity Center application that federates editors into the CMS"
  type        = string
  default     = "https://portal.sso.eu-west-2.amazonaws.com/saml/metadata/MjI1MTM1NzUwMTU5X2lucy03NTM1MzRkMTUwN2M3ZTVm"
}

variable "cms_domain_name" {
  description = "The hostname the CMS is served on, which fixes the Cognito callback URL"
  type        = string
  default     = "cms.staging.bloxswaps.com"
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
