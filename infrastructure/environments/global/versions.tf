terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }

  backend "s3" {
    bucket         = "bloxswaps-terraform-state"
    key            = "global/terraform.tfstate"
    region         = "us-east-2"
    encrypt        = true
    dynamodb_table = "bloxswaps-terraform-locks"
  }
}

provider "aws" {
  region = var.region

  default_tags {
    tags = {
      Terraform = "true"
      Project   = "bloxswaps"
    }
  }
}
