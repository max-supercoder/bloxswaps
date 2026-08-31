module "certificate" {
  source      = "../../modules/certificate"
  domain_name = "staging.bloxswaps.com"
}

module "network" {
  source = "../../modules/network"

  environment     = var.environment
  vpc_cidr        = var.vpc_cidr
  private_subnets = var.private_subnets
  public_subnets  = var.public_subnets
}

module "database" {
  source = "../../modules/database"

  environment     = var.environment
  private_subnets = module.network.private_subnets
  vpc_id          = module.network.vpc_id
  vpn_sg_id       = module.vpn.vpn_sg_id
  api_sg_id       = module.api.api_sg_id
  bot_api_sg_id   = module.bot_api.bot_api_sg_id
  cms_sg_id       = module.cms.cms_sg_id
  enable_cms      = true
  # No grafana in staging 
}

module "vpn" {
  source = "../../modules/vpn"

  environment   = var.environment
  vpc_id        = module.network.vpc_id
  vpc_cidr      = var.vpc_cidr
  ssh_key_name  = var.ssh_key_name
  public_subnet = module.network.public_subnets[0]
}

module "cluster" {
  source = "../../modules/cluster"

  environment = var.environment
  vpc_id      = module.network.vpc_id
}

module "api" {
  source = "../../modules/api"

  environment     = var.environment
  cluster_arn     = module.cluster.cluster_arn
  vpc_id          = module.network.vpc_id
  private_subnets = module.network.private_subnets
  public_subnets  = module.network.public_subnets
  certificate_arn = module.certificate.certificate_arn

  db_address    = module.database.db_address
  db_engine     = module.database.db_engine
  db_name       = module.database.db_name
  db_port       = module.database.db_port
  db_secret_arn = module.database.db_secret_arn

  redis_url = module.redis.redis_url

  proxy_secret_arn = module.proxy.proxy_secret_arn

  # Staging API should not be publicly accessible
  internal = true
}

module "proxy" {
  source = "../../modules/proxy"

  environment     = var.environment
  vpc_id          = module.network.vpc_id
  cluster_arn     = module.cluster.cluster_arn
  private_subnets = module.network.private_subnets
  public_subnets  = module.network.public_subnets
  certificate_arn = module.certificate.certificate_arn
}

module "redis" {
  source = "../../modules/redis"

  environment     = var.environment
  private_subnets = module.network.private_subnets
  vpc_id          = module.network.vpc_id
  client_sg_ids = {
    vpn     = module.vpn.vpn_sg_id
    api     = module.api.api_sg_id
    bot_api = module.bot_api.bot_api_sg_id
  }
}

module "bot_api" {
  source = "../../modules/bot-api"

  environment                    = var.environment
  cluster_arn                    = module.cluster.cluster_arn
  vpc_id                         = module.network.vpc_id
  vpn_sg_id                      = module.vpn.vpn_sg_id
  private_subnets                = module.network.private_subnets
  service_discovery_namespace_id = module.cluster.service_discovery_namespace_id

  db_address    = module.database.db_address
  db_engine     = module.database.db_engine
  db_name       = module.database.db_name
  db_port       = module.database.db_port
  db_secret_arn = module.database.db_secret_arn

  redis_url = module.redis.redis_url

  proxy_secret_arn = module.proxy.proxy_secret_arn
  proxy_url        = "https://proxy.staging.bloxswaps.com"
}

module "cms" {
  source = "../../modules/cms"

  environment     = var.environment
  cluster_arn     = module.cluster.cluster_arn
  vpc_id          = module.network.vpc_id
  private_subnets = module.network.private_subnets
  public_subnets  = module.network.public_subnets
  certificate_arn = module.certificate.certificate_arn
  region          = var.region

  container_image = var.cms_container_image

  domain_name       = var.cms_domain_name
  saml_metadata_url = var.cms_saml_metadata_url

  web_app_url   = var.cms_web_app_url
  s3_bucket     = var.cms_s3_bucket
  s3_public_url = var.cms_s3_public_url
  db_address    = module.database.db_address
  db_port       = module.database.db_port
  db_secret_arn = module.database.db_secret_arn
}
