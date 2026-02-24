# Shared ECR repositories amongst environments
module "ecr_proxy" {
  source = "../../modules/ecr"
  name   = "bloxswaps-proxy"
}

module "ecr_api" {
  source = "../../modules/ecr"
  name   = "bloxswaps-api"
}

module "iam_roles" {
  source = "../../modules/iam"
}

module "certificate" {
  source      = "../../modules/certificate"
  domain_name = "bloxswaps.com"
}
