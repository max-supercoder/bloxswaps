resource "aws_service_discovery_private_dns_namespace" "internal" {
  name        = "${var.environment}.internal"
  description = "Internal DNS lookup namespace for ${var.environment} environment"
  vpc         = var.vpc_id
}

module "ecs" {
  source  = "terraform-aws-modules/ecs/aws"
  version = "6.10.0"

  cluster_name = "bloxswaps-${var.environment}-cluster"
}
