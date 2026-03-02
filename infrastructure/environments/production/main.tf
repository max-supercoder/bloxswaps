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
  instance_class  = "db.t4g.small"
}

module "vpn" {
  source = "../../modules/vpn"

  environment   = var.environment
  vpc_id        = module.network.vpc_id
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
}

module "proxy" {
  source = "../../modules/proxy"

  environment                    = var.environment
  vpc_id                         = module.network.vpc_id
  cluster_arn                    = module.cluster.cluster_arn
  private_subnets                = module.network.private_subnets
  service_discovery_namespace_id = module.cluster.service_discovery_namespace_id
  api_sg_id                      = module.api.api_sg_id
  vpn_sg_id                      = module.vpn.vpn_sg_id
}

module "grafana" {
  source = "../../modules/grafana"

  environment                = var.environment
  vpc_id                     = module.network.vpc_id
  private_subnets            = module.network.private_subnets
  private_subnet_cidr_blocks = module.network.vpc_private_subnet_cidr_blocks
}
