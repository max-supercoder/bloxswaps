# The RDS managed secret only carries username/password and this image has no entrypoint to assemble
# a URL from those parts, so the whole connection string lives in the databaseUrl key, pasted by hand
resource "aws_secretsmanager_secret" "cms_secret" {
  name        = "bloxswaps/${var.environment}/cms-secret"
  description = "Bloxswaps ${var.environment} CMS secret"
}

# =========================================
# Network
# =========================================

# There is no ingress rule here, and that is the point. The tunnel sidecar establishes an outbound
# connection to Cloudflare and traffic arrives back down it, so the task has no reachable address
# at all — which is what makes trusting the Cf-Access-Jwt-Assertion header sound. An origin that
# can be reached directly lets anyone set that header themselves.
resource "aws_security_group" "cms" {
  name        = "bloxswaps-${var.environment}-cms-fargate-sg"
  description = "Egress only - reached through the Cloudflare tunnel, never directly"

  vpc_id = var.vpc_id

  tags = {
    Name = "bloxswaps-${var.environment}-cms-fargate-sg"
  }
}

resource "aws_vpc_security_group_egress_rule" "cms_outbound" {
  security_group_id = aws_security_group.cms.id
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1"
  description       = "Tunnel to Cloudflare, plus RDS, S3 and the public site"
}

# =========================================
# Service
# =========================================

module "ecs" {
  source  = "terraform-aws-modules/ecs/aws//modules/service"
  version = "6.10.0"

  name        = "bloxswaps-${var.environment}-cms-service"
  cluster_arn = var.cluster_arn

  cpu    = var.cpu
  memory = var.memory

  subnet_ids         = var.private_subnets
  security_group_ids = [aws_security_group.cms.id]

  ignore_task_definition_changes = true

  capacity_provider_strategy = {
    fargate = {
      capacity_provider = "FARGATE"
      weight            = 100
      base              = 1
    }
  }

  create_tasks_iam_role = true

  # Editor image uploads. The task role carries this instead of static keys — media.ts passes no
  # credentials when none are in the environment, so the SDK default chain picks this up.
  tasks_iam_role_statements = [
    {
      effect    = "Allow"
      actions   = ["s3:PutObject"]
      resources = ["arn:aws:s3:::${var.s3_bucket}/cms/*"]
    }
  ]

  task_exec_iam_statements = [
    {
      effect    = "Allow"
      actions   = ["secretsmanager:GetSecretValue"]
      resources = [aws_secretsmanager_secret.cms_secret.arn]
    },
    {
      effect    = "Allow"
      actions   = ["ecr:GetAuthorizationToken", "ecr:BatchCheckLayerAvailability", "ecr:GetDownloadUrlForLayer", "ecr:BatchGetImage"]
      resources = ["*"]
    }
  ]

  # No load_balancer block: there is no target group to register with.

  container_definitions = {
    "bloxswaps-${var.environment}-cms-container" = {
      image     = var.container_image
      essential = true

      portMappings = [
        {
          name          = "bloxswaps-cms-http"
          containerPort = var.port
          protocol      = "tcp"
        }
      ]

      healthCheck = {
        command     = ["CMD-SHELL", "curl -f http://localhost:${var.port}/healthz || exit 1"]
        interval    = 30
        timeout     = 5
        retries     = 2
        startPeriod = 60
      }

      # No NODE_ENV: the image bakes in production, and Next has no meaning for an environment name
      environment = [
        { name = "PORT", value = tostring(var.port) },
        { name = "AWS_REGION", value = var.region },
        { name = "AUTH_JWKS_URL", value = var.auth_jwks_url },
        { name = "AUTH_AUDIENCE", value = var.auth_audience },
        { name = "WEB_APP_URL", value = var.web_app_url },
        { name = "S3_BUCKET", value = var.s3_bucket },
        { name = "S3_PUBLIC_URL", value = var.s3_public_url }
      ]

      secrets = [
        {
          name      = "CMS_DATABASE_URL"
          valueFrom = "${aws_secretsmanager_secret.cms_secret.arn}:databaseUrl::"
        },
        # ECS resolves every key listed here at task start, so revalidateSecret must EXIST in the
        # secret even when unset — a missing key stops the task booting rather than degrading. Seed
        # it with an empty string, which the app reads as "cannot purge the public cache".
        {
          name      = "REVALIDATE_SECRET"
          valueFrom = "${aws_secretsmanager_secret.cms_secret.arn}:revalidateSecret::"
        }
      ]

      cloudwatch_log_group_name              = "/ecs/bloxswaps-${var.environment}-cms"
      cloudwatch_log_group_retention_in_days = 60
    }

    # Both containers share the task's network namespace, so the tunnel reaches the CMS on loopback
    # and the CMS never needs a published port. Essential: if the tunnel dies the task is
    # unreachable, and recycling it is better than leaving a service nothing can get to.
    "bloxswaps-${var.environment}-cms-tunnel" = {
      image     = var.cloudflared_image
      essential = true

      command = ["tunnel", "--no-autoupdate", "--metrics", "0.0.0.0:2000", "run"]

      # Which hostname maps to which port is configured on the Cloudflare side, because a
      # token-run tunnel takes its ingress rules from there rather than from a local config file.
      secrets = [
        {
          name      = "TUNNEL_TOKEN"
          valueFrom = "${aws_secretsmanager_secret.cms_secret.arn}:cloudflareTunnelToken::"
        }
      ]

      healthCheck = {
        command     = ["CMD-SHELL", "cloudflared --version || exit 1"]
        interval    = 30
        timeout     = 5
        retries     = 3
        startPeriod = 20
      }

      cloudwatch_log_group_name              = "/ecs/bloxswaps-${var.environment}-cms-tunnel"
      cloudwatch_log_group_retention_in_days = 60
    }
  }
}
