resource "aws_security_group" "db" {
  name        = "bloxswaps-${var.environment}-db-sg"
  description = "Allow inbound traffic from API and VPN"
  vpc_id      = var.vpc_id

  tags = {
    Name = "bloxswaps-${var.environment}-db-sg"
  }
}

resource "aws_vpc_security_group_ingress_rule" "db_from_api" {
  security_group_id = aws_security_group.db.id

  referenced_security_group_id = var.api_sg_id
  from_port                    = 5432
  to_port                      = 5432
  ip_protocol                  = "tcp"
  description                  = "Allow PostgreSQL access from API ECS Service"
}

resource "aws_vpc_security_group_ingress_rule" "db_from_vpn" {
  security_group_id = aws_security_group.db.id

  referenced_security_group_id = var.vpn_sg_id
  from_port                    = 5432
  to_port                      = 5432
  ip_protocol                  = "tcp"
  description                  = "Allow PostgreSQL access from VPN"
}

resource "aws_vpc_security_group_ingress_rule" "db_from_bot_api" {
  security_group_id = aws_security_group.db.id

  referenced_security_group_id = var.bot_api_sg_id
  from_port                    = 5432
  to_port                      = 5432
  ip_protocol                  = "tcp"
  description                  = "Allow PostgreSQL access from bot API ECS Service"
}

# Gated on a plain flag, not on the SG id: botops does not exist yet on a first apply, and a count
# that reads an unknown attribute fails the whole plan.
resource "aws_vpc_security_group_ingress_rule" "db_from_botops" {
  count = var.enable_botops ? 1 : 0

  security_group_id = aws_security_group.db.id

  referenced_security_group_id = var.botops_sg_id

  from_port   = 5432
  to_port     = 5432
  ip_protocol = "tcp"
  description = "Allow PostgreSQL access from botops ECS Service"
}

# Gated on a flag for the same reason as botops above: on a first apply the CMS security group does
# not exist yet, and a count that reads an unknown attribute fails the whole plan.
resource "aws_vpc_security_group_ingress_rule" "db_from_cms" {
  count = var.enable_cms ? 1 : 0

  security_group_id = aws_security_group.db.id

  referenced_security_group_id = var.cms_sg_id

  from_port   = 5432
  to_port     = 5432
  ip_protocol = "tcp"
  description = "Allow PostgreSQL access from the CMS ECS Service"
}

# Grafana is optional per-environment, so skip when no Grafana SG is supplied
resource "aws_vpc_security_group_ingress_rule" "db_from_grafana" {
  count = var.grafana_sg_id == null ? 0 : 1

  security_group_id = aws_security_group.db.id

  referenced_security_group_id = var.grafana_sg_id

  from_port   = 5432
  to_port     = 5432
  ip_protocol = "tcp"
  description = "Allow PostgreSQL access from Managed Grafana"
}

module "db" {
  source  = "terraform-aws-modules/rds/aws"
  version = "6.13.1"

  identifier = "bloxswaps-${var.environment}-db"

  engine               = "postgres"
  engine_version       = "17"
  family               = "postgres17"
  major_engine_version = "17"
  instance_class       = var.instance_class
  apply_immediately    = true

  allocated_storage     = 20
  max_allocated_storage = 100
  storage_type          = "gp3"

  manage_master_user_password = true

  publicly_accessible = false
  multi_az            = false

  db_name  = var.db_name
  username = var.db_username

  create_db_subnet_group = true
  subnet_ids             = var.private_subnets

  monitoring_interval    = 60
  create_monitoring_role = true
  monitoring_role_name   = "bloxswaps-${var.environment}-db-monitoring-role"

  performance_insights_enabled = true

  vpc_security_group_ids = [aws_security_group.db.id]

  deletion_protection      = var.environment == "production"
  delete_automated_backups = var.environment != "production"
  backup_retention_period  = var.environment == "production" ? 7 : 0
  skip_final_snapshot      = var.environment != "production"
}
