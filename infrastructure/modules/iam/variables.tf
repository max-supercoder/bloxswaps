variable "github_org" {
  type        = string
  description = "The GitHub organisation"
  default     = "Bloxswaps"
}

variable "github_repo" {
  type        = string
  description = "The GitHub repository"
  default     = "bloxswaps"
}

variable "account_id" {
  type        = string
  description = "The AWS account ID of resources"
  default     = "225135750159"
}
