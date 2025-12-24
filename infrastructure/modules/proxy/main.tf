resource "aws_secretsmanager_secret" "proxy_secret" {
  name        = "bloxswaps/${var.environment}/proxy-secret"
  description = "Bloxswaps ${var.environment} proxy secret env variable"
}

resource "aws_security_group" "proxy" {
  name        = "bloxswaps-${var.environment}-proxy-fargate-sg"
  description = "Allow traffic from VPN and API"

  vpc_id = var.vpc_id

  tags = {
    Name = "bloxswaps-${var.environment}-proxy-fargate-sg"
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

resource "aws_vpc_security_group_ingress_rule" "proxy_from_vpn" {
  security_group_id            = aws_security_group.proxy.id
  referenced_security_group_id = var.vpn_sg_id
  from_port                    = var.port
  to_port                      = var.port
  ip_protocol                  = "tcp"
  description                  = "Allow VPN to use proxy"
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

resource "aws_service_discovery_service" "proxy" {
  name = "proxy"

  dns_config {
    namespace_id = var.service_discovery_namespace_id

    dns_records {
      ttl  = 10
      type = "A"
    }

    routing_policy = "MULTIVALUE"
  }

  health_check_config {
    failure_threshold = 1
  }
}


module "ecs" {
  source  = "terraform-aws-modules/ecs/aws//modules/service"
  version = "6.10.0"

  name        = "bloxswaps-${var.environment}-proxy-service"
  cluster_arn = var.cluster_arn

  cpu    = 512
  memory = 1024

  subnet_ids         = var.private_subnets
  security_group_ids = [aws_security_group.proxy.id]

  capacity_provider_strategy = {
    spot = {
      capacity_provider = "FARGATE_SPOT"
      weight            = 100
      base              = 0
    }
  }

  create_tasks_iam_role = true

  task_exec_iam_statements = [
    {
      effect  = "Allow"
      actions = ["secretsmanager:GetSecretValue"]
      resources = [
        aws_secretsmanager_secret.proxy_secret.arn
      ]
    },
    {
      effect    = "Allow"
      actions   = ["ecr:GetAuthorizationToken", "ecr:BatchCheckLayerAvailability", "ecr:GetDownloadUrlForLayer", "ecr:BatchGetImage"]
      resources = ["*"]
    }
  ]

  service_registries = {
    registry_arn = aws_service_discovery_service.proxy.arn
  }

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
        { name = "PROXY_COUNTRY", value = var.proxy_country },
        { name = "PORT", value = tostring(var.port) },
        { name = "NODE_ENV", value = var.environment }
      ]

      secrets = [
        {
          name      = "PROXY_USERNAME_BASE"
          valueFrom = "${aws_secretsmanager_secret.proxy_secret.arn}:usernameBase::"
        },
        {
          name      = "PROXY_PASSWORD"
          valueFrom = "${aws_secretsmanager_secret.proxy_secret.arn}:password::"
        }
      ]

      cloudwatch_log_group_name              = "/ecs/bloxswaps-${var.environment}-proxy"
      cloudwatch_log_group_retention_in_days = 60
    }
  }
}
