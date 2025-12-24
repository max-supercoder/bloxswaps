
resource "aws_security_group" "proxy" {
  name        = "bloxswaps-${var.environment}-proxy-fargate-sg"
  description = "Allow traffic from VPN and API"

  vpc_id = var.vpc_id

  tags = {
    Name = "bloxswaps-${var.environment}-api-fargate-sg"
  }
}

resource "aws_vpc_security_group_ingress_rule" "proxy_from_api" {
  security_group_id            = aws_security_group.proxy.id
  referenced_security_group_id = var.api_sg_id
  from_port                    = var.port
  to_port                      = var.port
  ip_protocol                  = "tcp"
  description                  = "Allow API to use proxy"
}

resource "aws_vpc_security_group_ingress_rule" "proxy_from_api" {
  security_group_id            = aws_security_group.proxy.id
  referenced_security_group_id = var.vpn_sg_id
  from_port                    = var.port
  to_port                      = var.port
  ip_protocol                  = "tcp"
  description                  = "Allow API to use proxy"
}

resource "aws_vpc_security_group_egress_rule" "internet" {
  security_group_id = aws_security_group.proxy.id
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1"
}

resource "aws_ecr_repository" "ecr" {
  name                 = "bloxswaps/${var.environment}/proxy"
  image_tag_mutability = "MUTABLE"
  force_delete         = var.environment != "production"

  image_scanning_configuration {
    scan_on_push = true
  }
}

module "ecs" {
  source  = "terraform-aws-modules/ecs/aws//modules/service"
  version = "6.10.0"

  name = "bloxswaps-${var.environment}-api-service"

  cpu    = 512
  memory = 1024

  subnet_ids         = var.private_subnets
  security_group_ids = [aws_security_group.api.id]


  load_balancer = {
    service = {
      target_group_arn = module.alb.target_groups["api-tg"].arn
      container_name   = "bloxswaps-${var.environment}-api-container"
      container_port   = var.port
    }
  }

  capacity_provider_strategy = [
    {
      capacity_provider = "FARGATE_SPOT"
      weight            = 100
      base              = 0
    }
  ]

  create_tasks_iam_role = true

  container_definitions = {
    "bloxswaps-${var.environment}-proxy-container" = {
      image     = var.container_image
      cpu       = 256
      memory    = 512
      essential = true

      portMappings = [
        {
          name          = "bloxswaps-proxy-http"
          containerPort = var.port
          protocol      = "tcp"
        }
      ]

      environment = [
        { name = "PROXY_HOST", value = var.proxy_host },
        { name = "PROXY_PORT", value = tostring(var.proxy_port) },
        { name = "PROXY_USERNAME_BASE", value = var.proxy_username_base },
        { name = "PROXY_PASSWORD", value = var.proxy_password },
        { name = "PROXY_COUNTRY", value = var.proxy_country },
        { name = "PORT", value = tostring(var.port) },
        { name = "NODE_ENV", value = var.environment }
      ]

      cloudwatch_log_group_name              = "/ecs/bloxswaps-${var.environment}-proxy"
      cloudwatch_log_group_retention_in_days = 60
    }
  }
}
