resource "aws_secretsmanager_secret" "proxy_secret" {
  name        = "bloxswaps/${var.environment}/proxy-secret"
  description = "Bloxswaps ${var.environment} proxy secret"
}

resource "aws_security_group" "alb" {
  name        = "bloxswaps-${var.environment}-proxy-alb-sg"
  description = "Allow HTTP/HTTPS from the internet"

  vpc_id = var.vpc_id

  tags = {
    Name = "bloxswaps-${var.environment}-proxy-alb-sg"
  }
}

resource "aws_vpc_security_group_ingress_rule" "alb_http_ipv4" {
  security_group_id = aws_security_group.alb.id
  from_port         = 80
  to_port           = 80
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "tcp"
  description       = "Allow IPv4 HTTP from internet"
}

resource "aws_vpc_security_group_ingress_rule" "alb_https_ipv4" {
  security_group_id = aws_security_group.alb.id
  from_port         = 443
  to_port           = 443
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "tcp"
  description       = "Allow IPv4 HTTPS from internet"
}

resource "aws_vpc_security_group_ingress_rule" "alb_http_ipv6" {
  security_group_id = aws_security_group.alb.id
  from_port         = 80
  to_port           = 80
  cidr_ipv6         = "::/0"
  ip_protocol       = "tcp"
  description       = "Allow IPv6 HTTP from internet"
}

resource "aws_vpc_security_group_ingress_rule" "alb_https_ipv6" {
  security_group_id = aws_security_group.alb.id
  from_port         = 443
  to_port           = 443
  cidr_ipv6         = "::/0"
  ip_protocol       = "tcp"
  description       = "Allow IPv6 HTTPS from internet "
}

resource "aws_vpc_security_group_egress_rule" "alb_outbound" {
  security_group_id = aws_security_group.alb.id
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1"
  description       = "Allow ALB to proxy targets"
}

resource "aws_security_group" "proxy" {
  name        = "bloxswaps-${var.environment}-proxy-fargate-sg"
  description = "Allow traffic from ALB"

  vpc_id = var.vpc_id

  tags = {
    Name = "bloxswaps-${var.environment}-proxy-fargate-sg"
  }
}

resource "aws_vpc_security_group_ingress_rule" "proxy_from_alb" {
  security_group_id            = aws_security_group.proxy.id
  referenced_security_group_id = aws_security_group.alb.id
  from_port                    = var.port
  to_port                      = var.port
  ip_protocol                  = "tcp"
  description                  = "Allow traffic from ALB"
}

resource "aws_vpc_security_group_egress_rule" "proxy_outbound" {
  security_group_id = aws_security_group.proxy.id
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1"
  description       = "Allow traffic from proxy to anywhere"
}

module "alb" {
  source  = "terraform-aws-modules/alb/aws"
  version = "10.3.0"

  name    = "bloxswaps-${var.environment}-proxy-alb"
  vpc_id  = var.vpc_id
  subnets = var.public_subnets

  security_groups            = [aws_security_group.alb.id]
  enable_deletion_protection = var.environment == "production"

  listeners = {
    proxy-http-https-redirect = {
      port     = 80
      protocol = "HTTP"
      redirect = {
        port        = "443"
        protocol    = "HTTPS"
        status_code = "HTTP_301"
      }
    }
    proxy-https = {
      port            = 443
      protocol        = "HTTPS"
      certificate_arn = var.certificate_arn
      forward = {
        target_group_key = "proxy-tg"
      }
    }
  }

  target_groups = {
    proxy-tg = {
      name              = "bloxswaps-${var.environment}-proxy-tg"
      protocol          = "HTTP"
      target_type       = "ip"
      port              = var.port
      create_attachment = false

      health_check = {
        enabled             = true
        path                = "/health"
        matcher             = "200"
        interval            = 30
        timeout             = 5
        healthy_threshold   = 2
        unhealthy_threshold = 2
      }

      deregistration_delay = 10
    }
  }

  tags = {
    Terraform   = "true"
    Environment = var.environment
  }
}

module "ecs" {
  source  = "terraform-aws-modules/ecs/aws//modules/service"
  version = "6.10.0"

  name        = "bloxswaps-${var.environment}-proxy-service"
  cluster_arn = var.cluster_arn

  cpu    = var.cpu
  memory = var.memory

  subnet_ids         = var.private_subnets
  security_group_ids = [aws_security_group.proxy.id]

  ignore_task_definition_changes = true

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

  load_balancer = {
    service = {
      target_group_arn = module.alb.target_groups["proxy-tg"].arn
      container_name   = "bloxswaps-${var.environment}-proxy-container"
      container_port   = var.port
    }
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

      healthCheck = {
        command     = ["CMD-SHELL", "curl -f http://localhost:${var.port}/health || exit 1"]
        interval    = 30
        timeout     = 5
        retries     = 2
        startPeriod = 60
      }

      environment = [
        { name = "PORT", value = tostring(var.port) },
        { name = "NODE_ENV", value = var.environment },
        { name = "PROXY_REFRESH_INTERVAL", value = tostring(var.proxy_refresh_interval) },
        { name = "PROXY_COUNTRY", value = var.proxy_country },
        { name = "TIMEOUT", value = tostring(var.timeout) },
        { name = "RETRIES", value = tostring(var.retries) },
        { name = "ZENROWS_HOST", value = var.zenrows_host },
        { name = "ZENROWS_PORT", value = tostring(var.zenrows_port) }
      ]

      secrets = [
        {
          name      = "PROXY_KEY"
          valueFrom = "${aws_secretsmanager_secret.proxy_secret.arn}:key::"
        },
        {
          name      = "WEBSHARE_API_TOKEN"
          valueFrom = "${aws_secretsmanager_secret.proxy_secret.arn}:webshareApiToken::"
        },
        {
          name      = "ZENROWS_USER"
          valueFrom = "${aws_secretsmanager_secret.proxy_secret.arn}:zenrowsUser::"
        },
        {
          name      = "ZENROWS_PASS"
          valueFrom = "${aws_secretsmanager_secret.proxy_secret.arn}:zenrowsPass::"
        }
      ]

      cloudwatch_log_group_name              = "/ecs/bloxswaps-${var.environment}-proxy"
      cloudwatch_log_group_retention_in_days = 60
    }
  }
}
