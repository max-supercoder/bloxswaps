locals {
  # bot_ws_url = "ws://${aws_service_discovery_service.bot_api.name}.${var.environment}.internal:${var.port}${var.bot_ws_path}"
  bot_ws_url = "ws://10.8.0.4:80/bot"
}

resource "aws_secretsmanager_secret" "bot_api_secret" {
  name        = "bloxswaps/${var.environment}/bot-api-secret"
  description = "Bloxswaps ${var.environment} bot API secret"
}

resource "aws_service_discovery_service" "bot_api" {
  name = "bot-api"

  dns_config {
    namespace_id = var.service_discovery_namespace_id

    dns_records {
      ttl  = 10
      type = "A"
    }

    routing_policy = "MULTIVALUE"
  }

}

resource "aws_security_group" "bot_api" {
  name        = "bloxswaps-${var.environment}-bot-api-fargate-sg"
  description = "Allow traffic to bot API service from VPN"

  vpc_id = var.vpc_id

  tags = {
    Name = "bloxswaps-${var.environment}-bot-api-fargate-sg"
  }
}

resource "aws_vpc_security_group_ingress_rule" "bot_api_from_vpn" {
  security_group_id            = aws_security_group.bot_api.id
  referenced_security_group_id = var.vpn_sg_id
  from_port                    = var.port
  to_port                      = var.port
  ip_protocol                  = "tcp"
  description                  = "Allow traffic from VPN"
}

resource "aws_vpc_security_group_egress_rule" "bot_api_outbound" {
  security_group_id = aws_security_group.bot_api.id
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1"
  description       = "Allow traffic from bot API to anywhere"
}

module "ecs" {
  source  = "terraform-aws-modules/ecs/aws//modules/service"
  version = "6.10.0"

  name        = "bloxswaps-${var.environment}-bot-api-service"
  cluster_arn = var.cluster_arn

  cpu    = 256
  memory = 512

  subnet_ids         = var.private_subnets
  security_group_ids = [aws_security_group.bot_api.id]

  ignore_task_definition_changes = true

  capacity_provider_strategy = {
    fargate = {
      capacity_provider = "FARGATE"
      weight            = 100
      base              = 1
    }
  }

  create_tasks_iam_role = true

  task_exec_iam_statements = [
    {
      effect  = "Allow"
      actions = ["secretsmanager:GetSecretValue"]
      resources = [
        var.db_secret_arn,
        var.proxy_secret_arn,
        aws_secretsmanager_secret.bot_api_secret.arn
      ]
    },
    {
      effect    = "Allow"
      actions   = ["ecr:GetAuthorizationToken", "ecr:BatchCheckLayerAvailability", "ecr:GetDownloadUrlForLayer", "ecr:BatchGetImage"]
      resources = ["*"]
    }
  ]

  service_registries = {
    registry_arn = aws_service_discovery_service.bot_api.arn
  }

  container_definitions = {
    "bloxswaps-${var.environment}-bot-api-container" = {
      image                  = var.container_image
      cpu                    = 256
      memory                 = 512
      essential              = true
      readonlyRootFilesystem = false

      portMappings = [
        {
          name          = "bloxswaps-bot-api-http"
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
        { name = "DB_HOST", value = var.db_address },
        { name = "DB_PORT", value = tostring(var.db_port) },
        { name = "DB_NAME", value = var.db_name },
        { name = "DB_ENGINE", value = var.db_engine },
        { name = "REDIS_URL", value = var.redis_url },
        { name = "PROXY_URL", value = var.proxy_url },
        { name = "PROXY_ENABLED", value = tostring(var.proxy_enabled) },
        { name = "BOT_WS_URL", value = local.bot_ws_url }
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
          name      = "PROXY_KEY"
          valueFrom = "${var.proxy_secret_arn}:key::"
        },
        {
          name      = "DISCORD_WEBHOOK_URL"
          valueFrom = "${aws_secretsmanager_secret.bot_api_secret.arn}:discordWebhookUrl::"
        },
        {
          name      = "SITE_AUTH_KEY"
          valueFrom = "${aws_secretsmanager_secret.bot_api_secret.arn}:siteAuthKey::"
        },
        {
          name      = "BOT_AUTH_TOKEN"
          valueFrom = "${aws_secretsmanager_secret.bot_api_secret.arn}:botAuthToken::"
        }
      ]

      cloudwatch_log_group_name              = "/ecs/bloxswaps-${var.environment}-bot-api"
      cloudwatch_log_group_retention_in_days = 60
    }
  }
}
