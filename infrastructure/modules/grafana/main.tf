resource "aws_security_group" "grafana" {
  name        = "bloxswaps-${var.environment}-grafana-sg"
  description = "Security group for Bloxswaps Managed Grafana"
  vpc_id      = var.vpc_id
}

resource "aws_vpc_security_group_egress_rule" "grafana_postgres" {
  for_each = toset(var.private_subnet_cidr_blocks)

  security_group_id = aws_security_group.grafana.id
  description       = "Allow grafana traffic to Postgres"

  ip_protocol = "-1"
  cidr_ipv4   = each.value
}

module "managed_grafana" {
  source = "terraform-aws-modules/managed-service-grafana/aws"

  name        = "bloxswaps-${var.environment}-grafana"
  description = "Bloxswaps Managed Grafana Instance"

  associate_license = false

  create_security_group = false

  vpc_configuration = {
    subnet_ids         = var.private_subnets
    security_group_ids = [aws_security_group.grafana.id]
  }

  role_associations = {
    "ADMIN" = {
      user_ids = var.admin_sso_user_ids
    }
  }
}
