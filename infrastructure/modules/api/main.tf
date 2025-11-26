
# Do automatic session secret generation, will be stored in state file, but this is kept in encrypted S3 bucket with strict IAM perms so is fine
resource "random_password" "session_secret" {
  length  = 32
  special = false
}

resource "aws_secretsmanager_secret" "session_secret" {
  name        = "bloxswaps/${var.environment}/session-secret"
  description = "Bloxswaps ${var.environment} session secret env variable"

  tags = {
    Terraform   = "true"
    Environment = var.environment
  }
}

resource "aws_secretsmanager_secret_version" "session_secret" {
  secret_id = aws_secretsmanager_secret.session_secret.id

  secret_string = jsonencode({
    secret = random_password.session_secret.result
  })
}

resource "aws_security_group" "alb" {
  name        = "bloxswaps-${var.environment}-api-alb-sg"
  description = "Allow HTTP/HTTPS from the internet"

  vpc_id = var.vpc_id

  tags = {
    Terraform   = "true"
    Environment = var.environment
    Name        = "bloxswaps-${var.environment}-api-alb-sg"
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
  description       = "Allow ALB to API targets"
}

resource "aws_security_group" "api" {
  name        = "bloxswaps-${var.environment}-api-fargate-sg"
  description = "Allow traffic from ALB"

  vpc_id = var.vpc_id

  tags = {
    Terraform   = "true"
    Environment = var.environment
    Name        = "bloxswaps-${var.environment}-api-fargate-sg"
  }
}

resource "aws_vpc_security_group_ingress_rule" "api_from_alb" {
  security_group_id = aws_security_group.api.id

  referenced_security_group_id = aws_security_group.alb.id
  from_port                    = var.api_port
  to_port                      = var.api_port
  ip_protocol                  = "tcp"
  description                  = "Allow traffic from ALB"
}

resource "aws_vpc_security_group_egress_rule" "api_outbound" {
  security_group_id = aws_security_group.api.id

  cidr_ipv4   = "0.0.0.0/0"
  ip_protocol = "-1"
  description = "Allow traffic from API to anywhere"
}

module "alb" {
  source  = "terraform-aws-modules/alb/aws"
  version = "10.3.0"

  name    = "bloxswaps-${var.environment}-api-alb"
  vpc_id  = var.vpc_id
  subnets = var.public_subnets

  security_groups            = [aws_security_group.alb.id]
  enable_deletion_protection = var.environment == "production"

  listeners = {
    api-http-https-redirect = {
      port     = 80
      protocol = "HTTP"
      redirect = {
        port        = "443"
        protocol    = "HTTPS"
        status_code = "HTTP_301"
      }
    }
    api-https = {
      port            = 443
      protocol        = "HTTPS"
      certificate_arn = var.certificate_arn
      forward = {
        target_group_key = "api-tg"
      }
    }
  }

  target_groups = {
    api-tg = {
      name        = "bloxswaps-${var.environment}-api-tg"
      protocol    = "HTTP"
      target_type = "ip"
      port        = var.api_port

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

resource "aws_ecr_repository" "ecr" {
  name                 = "bloxswaps/${var.environment}/api"
  image_tag_mutability = "MUTABLE"
  force_delete         = var.environment != "production"

  image_scanning_configuration {
    scan_on_push = true
  }
}

module "ecs" {
  source  = "terraform-aws-modules/ecs/aws"
  version = "6.10.0"

  cluster_name = "bloxswaps-${var.environment}-cluster"

  services = {
    api-service = {
      name = "bloxswaps-${var.environment}-api-service"

      cpu    = 512
      memory = 1024

      subnet_ids         = var.private_subnets
      security_group_ids = [aws_security_group.api.id]


      load_balancer = {
        service = {
          target_group_arn = module.alb.target_groups["api-tg"].arn
          container_name   = "bloxswaps-${var.environment}-api-container"
          container_port   = var.api_port
        }
      }

      create_tasks_iam_role = true
      task_exec_iam_statements = [
        {
          effect  = "Allow"
          actions = ["secretsmanager:GetSecretValue"]
          resources = [
            var.db_secret_arn,
            aws_secretsmanager_secret.session_secret.arn
          ]
        },
        {
          effect    = "Allow"
          actions   = ["ecr:GetAuthorizationToken", "ecr:BatchCheckLayerAvailability", "ecr:GetDownloadUrlForLayer", "ecr:BatchGetImage"]
          resources = ["*"]
        }
      ]

      container_definitions = {
        "bloxswaps-${var.environment}-api-container" = {
          image     = var.container_image
          cpu       = 512
          memory    = 1024
          essential = true

          port_mappings = [
            {
              name          = "bloxswaps-api-http"
              containerPort = var.api_port
              protocol      = "tcp"
            }
          ]

          environment = [
            { name = "DB_HOST", value = var.db_address },
            { name = "DB_PORT", value = tostring(var.db_port) },
            { name = "DB_NAME", value = var.db_name },
            { name = "DB_ENGINE", value = var.db_engine },
            { name = "NODE_ENV", value = var.environment },
            { name = "PORT", value = tostring(var.api_port) }
          ]

          secrets = [
            {
              name      = "DB_USERNAME"
              valueFrom = "${var.db_secret_arn}:username::"
            },
            {
              name      = "DB_PASSWORD"
              valueFrom = "${var.db_secret_arn}:password::"
            },
            {
              name      = "SESSION_SECRET"
              valueFrom = "${aws_secretsmanager_secret.session_secret.arn}:secret::"
            }
          ]

          enable_cloudwatch_logging = true
          log_configuration = {
            logDriver = "awslogs"
            options = {
              "awslogs-group"         = "/ecs/bloxswaps-${var.environment}-api"
              "awslogs-region"        = "us-east-2"
              "awslogs-stream-prefix" = "ecs"
              "awslogs-create-group"  = "true"
            }
          }
        }
      }
    }

    create_cloudwatch_log_group            = true
    cloudwatch_log_group_name              = "/ecs/bloxswaps-${var.environment}-api"
    cloudwatch_log_group_retention_in_days = var.environment == "production" ? 90 : 7
  }

  tags = {
    terraform   = "true"
    Environment = var.environment
  }
}
