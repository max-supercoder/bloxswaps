# Shared ECR repositories amongst environments
module "ecr_proxy" {
  source = "../../modules/ecr"
  name   = "bloxswaps-proxy"
}

module "ecr_api" {
  source = "../../modules/ecr"
  name   = "bloxswaps-api"
}

module "ecr_bot_api" {
  source = "../../modules/ecr"
  name   = "bloxswaps-bot-api"
}

module "ecr_botops" {
  source = "../../modules/ecr"
  name   = "bloxswaps-botops"
}

module "ecr_cms" {
  source = "../../modules/ecr"
  name   = "bloxswaps-cms"
}

module "iam_roles" {
  source = "../../modules/iam"
}

module "certificate" {
  source      = "../../modules/certificate"
  domain_name = "bloxswaps.com"
}
