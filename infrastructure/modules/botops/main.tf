# The RDS managed secret only carries username/password and this image has no entrypoint to assemble
# a URL from those parts, so the whole connection string lives in the databaseUrl key, pasted by hand
resource "aws_secretsmanager_secret" "botops_secret" {
  name        = "bloxswaps/${var.environment}/botops-secret"
  description = "Bloxswaps ${var.environment} botops secret"
}

resource "aws_cognito_user_pool" "botops" {
  name = "bloxswaps-${var.environment}-botops"

  # Every operator federates in from Identity Center, so there is nothing to sign up for here
  admin_create_user_config {
    allow_admin_create_user_only = true
  }

  # Unused — roles are read from the directory, not a claim. Cognito refuses to drop a schema item
  # once the pool exists, so removing this block fails the apply rather than tidying anything.
  schema {
    name                = "groups"
    attribute_data_type = "String"
    mutable             = true

    string_attribute_constraints {
      min_length = 1
      max_length = 2048
    }
  }
}

resource "aws_cognito_user_pool_domain" "botops" {
  domain       = "bloxswaps-${var.environment}-botops"
  user_pool_id = aws_cognito_user_pool.botops.id
}

# Absent on the first apply — see var.saml_metadata_url. Until it exists nobody can sign in, which
# is the safe direction: admin_create_user_only leaves the pool with no local accounts either.
resource "aws_cognito_identity_provider" "identity_center" {
  count = var.saml_metadata_url == "" ? 0 : 1

  user_pool_id  = aws_cognito_user_pool.botops.id
  provider_name = "IdentityCenter"
  provider_type = "SAML"

  provider_details = {
    MetadataURL = var.saml_metadata_url
    IDPSignout  = "true"
  }

  # Only email: Identity Center cannot send group membership, so the console reads it from the
  # directory instead. See modules/botops tasks_iam_role_statements.
  attribute_mapping = {
    email = "email"
  }
}

resource "aws_cognito_user_pool_client" "botops" {
  name         = "bloxswaps-${var.environment}-botops-alb"
  user_pool_id = aws_cognito_user_pool.botops.id

  generate_secret                      = true
  allowed_oauth_flows                  = ["code"]
  allowed_oauth_flows_user_pool_client = true
  allowed_oauth_scopes                 = ["openid", "email", "profile"]
  supported_identity_providers         = aws_cognito_identity_provider.identity_center[*].provider_name

  # The ALB always completes the code exchange on this path, so it is the only callback worth allowing
  callback_urls = ["https://${var.domain_name}/oauth2/idpresponse"]
}

resource "aws_security_group" "alb" {
  name        = "bloxswaps-${var.environment}-botops-alb-sg"
  description = "Allow HTTP/HTTPS from the internet"

  vpc_id = var.vpc_id

  tags = {
    Name = "bloxswaps-${var.environment}-botops-alb-sg"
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
  description       = "Allow IPv6 HTTPS from internet"
}

resource "aws_vpc_security_group_egress_rule" "alb_outbound" {
  security_group_id = aws_security_group.alb.id
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1"
  description       = "Allow ALB to botops targets"
}

resource "aws_security_group" "botops" {
  name        = "bloxswaps-${var.environment}-botops-fargate-sg"
  description = "Allow traffic from ALB"

  vpc_id = var.vpc_id

  tags = {
    Name = "bloxswaps-${var.environment}-botops-fargate-sg"
  }
}

resource "aws_vpc_security_group_ingress_rule" "botops_from_alb" {
  security_group_id            = aws_security_group.botops.id
  referenced_security_group_id = aws_security_group.alb.id
  from_port                    = var.port
  to_port                      = var.port
  ip_protocol                  = "tcp"
  description                  = "Allow traffic from ALB"
}

resource "aws_vpc_security_group_egress_rule" "botops_outbound" {
  security_group_id = aws_security_group.botops.id
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1"
  description       = "Allow traffic from botops to anywhere"
}

module "alb" {
  source  = "terraform-aws-modules/alb/aws"
  version = "10.3.0"

  name    = "bloxswaps-${var.environment}-botops-alb"
  vpc_id  = var.vpc_id
  subnets = var.public_subnets

  security_groups            = [aws_security_group.alb.id]
  enable_deletion_protection = var.environment == "production"

  listeners = {
    botops-http-https-redirect = {
      port     = 80
      protocol = "HTTP"
      redirect = {
        port        = "443"
        protocol    = "HTTPS"
        status_code = "HTTP_301"
      }
    }
    botops-https = {
      port            = 443
      protocol        = "HTTPS"
      certificate_arn = var.certificate_arn
      authenticate_cognito = {
        on_unauthenticated_request = "authenticate"
        scope                      = "openid email profile"
        session_cookie_name        = "bloxswaps-${var.environment}-botops-session"
        session_timeout            = 43200
        user_pool_arn              = aws_cognito_user_pool.botops.arn
        user_pool_client_id        = aws_cognito_user_pool_client.botops.id
        user_pool_domain           = aws_cognito_user_pool_domain.botops.domain
      }
      forward = {
        target_group_key = "botops-tg"
      }
    }
  }

  target_groups = {
    botops-tg = {
      name              = "bloxswaps-${var.environment}-botops-tg"
      protocol          = "HTTP"
      target_type       = "ip"
      port              = var.port
      create_attachment = false

      # Health checks reach the target past the listener's Cognito action, so this route is unauthenticated
      health_check = {
        enabled             = true
        path                = "/api/health"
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

  name        = "bloxswaps-${var.environment}-botops-service"
  cluster_arn = var.cluster_arn

  cpu    = var.cpu
  memory = var.memory

  subnet_ids         = var.private_subnets
  security_group_ids = [aws_security_group.botops.id]

  ignore_task_definition_changes = true

  capacity_provider_strategy = {
    fargate = {
      capacity_provider = "FARGATE"
      weight            = 100
      base              = 1
    }
  }

  create_tasks_iam_role = true

  # Identity Center cannot put group membership in the SAML assertion, so the console reads it back
  tasks_iam_role_statements = [
    {
      effect = "Allow"
      actions = [
        "identitystore:GetUserId",
        "identitystore:ListGroupMembershipsForMember",
        "identitystore:DescribeGroup",
      ]
      resources = ["*"]
    }
  ]

  task_exec_iam_statements = [
    {
      effect  = "Allow"
      actions = ["secretsmanager:GetSecretValue"]
      resources = [
        var.proxy_secret_arn,
        var.bot_api_secret_arn,
        aws_secretsmanager_secret.botops_secret.arn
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
      target_group_arn = module.alb.target_groups["botops-tg"].arn
      container_name   = "bloxswaps-${var.environment}-botops-container"
      container_port   = var.port
    }
  }

  container_definitions = {
    "bloxswaps-${var.environment}-botops-container" = {
      image     = var.container_image
      cpu       = var.cpu
      memory    = var.memory
      essential = true

      portMappings = [
        {
          name          = "bloxswaps-botops-http"
          containerPort = var.port
          protocol      = "tcp"
        }
      ]

      healthCheck = {
        command     = ["CMD-SHELL", "curl -f http://localhost:${var.port}/api/health || exit 1"]
        interval    = 30
        timeout     = 5
        retries     = 2
        startPeriod = 60
      }

      # No NODE_ENV: the image bakes in production, and Next has no meaning for an environment name
      environment = [
        { name = "PORT", value = tostring(var.port) },
        { name = "AWS_REGION", value = var.region },
        { name = "REDIS_URL", value = var.redis_url },
        { name = "PROXY_URL", value = var.proxy_url },
        { name = "BOT_SOCKETIO_URL", value = var.bot_socketio_url },
        { name = "BOTOPS_ALB_ARN", value = module.alb.arn },
        { name = "IDENTITY_STORE_ID", value = var.identity_store_id },
        { name = "IDENTITY_CENTER_REGION", value = var.identity_center_region }
      ]

      secrets = [
        {
          name      = "DATABASE_URL"
          valueFrom = "${aws_secretsmanager_secret.botops_secret.arn}:databaseUrl::"
        },
        {
          name      = "PROXY_KEY"
          valueFrom = "${var.proxy_secret_arn}:key::"
        },
        {
          name      = "SITE_AUTH_KEY"
          valueFrom = "${var.bot_api_secret_arn}:siteAuthKey::"
        },
        # The VAPID keypair the console signs push notifications with. All three are optional in the
        # app: absent, notifications are inert rather than fatal. They live together because a
        # mismatched public/private pair silently fails, so they can only be rotated as a set.
        {
          name      = "WEB_PUSH_SUBJECT"
          valueFrom = "${aws_secretsmanager_secret.botops_secret.arn}:webPushSubject::"
        },
        {
          name      = "WEB_PUSH_PUBLIC_KEY"
          valueFrom = "${aws_secretsmanager_secret.botops_secret.arn}:webPushPublicKey::"
        },
        {
          name      = "WEB_PUSH_PRIVATE_KEY"
          valueFrom = "${aws_secretsmanager_secret.botops_secret.arn}:webPushPrivateKey::"
        },
        # NegTVN solves a bot's game-join captcha from its cookie, on an operator's say-so. Optional
        # in the app: absent, the solve action reports itself unconfigured rather than failing.
        # ECS resolves every key listed here when the task starts, so negtvnKey must EXIST in the
        # secret even when NegTVN is unconfigured - a missing key stops the console booting at all
        # rather than degrading. It is seeded with an empty string, which the app reads as unset.
        {
          name      = "NEGTVN_KEY"
          valueFrom = "${aws_secretsmanager_secret.botops_secret.arn}:negtvnKey::"
        }
      ]

      cloudwatch_log_group_name              = "/ecs/bloxswaps-${var.environment}-botops"
      cloudwatch_log_group_retention_in_days = 60
    }
  }
}
