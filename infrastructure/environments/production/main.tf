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
  grafana_sg_id   = module.grafana.grafana_sg_id
  bot_api_sg_id   = module.bot_api.bot_api_sg_id
  cms_sg_id       = module.cms.cms_sg_id
  enable_cms      = true
  botops_sg_id    = module.botops.botops_sg_id
  enable_botops   = true
  instance_class  = "db.r7g.large"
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
  certificate_arn = var.certificate_arn

  db_address    = module.database.db_address
  db_engine     = module.database.db_engine
  db_name       = module.database.db_name
  db_port       = module.database.db_port
  db_secret_arn = module.database.db_secret_arn

  redis_url = module.redis.redis_url

  proxy_secret_arn = module.proxy.proxy_secret_arn

  cpu    = 2048
  memory = 4096

  desired_count            = 2
  autoscaling_min_capacity = 2
  autoscaling_max_capacity = 10
}

module "proxy" {
  source = "../../modules/proxy"

  environment     = var.environment
  vpc_id          = module.network.vpc_id
  cluster_arn     = module.cluster.cluster_arn
  private_subnets = module.network.private_subnets
  public_subnets  = module.network.public_subnets
  certificate_arn = var.certificate_arn

  cpu    = 512
  memory = 1024
}

module "grafana" {
  source = "../../modules/grafana"

  environment                = var.environment
  vpc_id                     = module.network.vpc_id
  private_subnets            = module.network.private_subnets
  private_subnet_cidr_blocks = module.network.vpc_private_subnet_cidr_blocks
}

module "redis" {
  source = "../../modules/redis"

  environment     = var.environment
  node_type       = "cache.m7g.large"
  private_subnets = module.network.private_subnets
  vpc_id          = module.network.vpc_id
  client_sg_ids = {
    vpn     = module.vpn.vpn_sg_id
    api     = module.api.api_sg_id
    bot_api = module.bot_api.bot_api_sg_id
    botops  = module.botops.botops_sg_id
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
}

module "botops" {
  source = "../../modules/botops"

  environment     = var.environment
  cluster_arn     = module.cluster.cluster_arn
  vpc_id          = module.network.vpc_id
  private_subnets = module.network.private_subnets
  public_subnets  = module.network.public_subnets
  certificate_arn = var.certificate_arn
  region          = var.region

  saml_metadata_url = var.botops_saml_metadata_url
  identity_store_id = "d-9c67558979"

  redis_url = module.redis.redis_url

  proxy_secret_arn   = module.proxy.proxy_secret_arn
  bot_api_secret_arn = module.bot_api.bot_api_secret_arn
}

module "cms" {
  source = "../../modules/cms"

  environment     = var.environment
  cluster_arn     = module.cluster.cluster_arn
  vpc_id          = module.network.vpc_id
  private_subnets = module.network.private_subnets
  public_subnets  = module.network.public_subnets
  certificate_arn = var.certificate_arn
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
