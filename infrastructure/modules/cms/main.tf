# Only the revalidate secret lives here now. The database credentials come straight from the RDS
# managed secret, which rotates — a copied connection string in this bucket went stale every seven
# days and took every query down with it.
resource "aws_secretsmanager_secret" "cms_secret" {
  name        = "bloxswaps/${var.environment}/cms-secret"
  description = "Bloxswaps ${var.environment} CMS secret"
}

# =========================================
# Identity
# =========================================

resource "aws_cognito_user_pool" "cms" {
  name = "bloxswaps-${var.environment}-cms"

  # Every editor federates in from Identity Center, so there is nothing to sign up for here
  admin_create_user_config {
    allow_admin_create_user_only = true
  }
}

resource "aws_cognito_user_pool_domain" "cms" {
  domain       = "bloxswaps-${var.environment}-cms"
  user_pool_id = aws_cognito_user_pool.cms.id
}

# Absent on the first apply — see var.saml_metadata_url. Until it exists nobody can sign in, which
# is the safe direction: admin_create_user_only leaves the pool with no local accounts either.
resource "aws_cognito_identity_provider" "identity_center" {
  count = var.saml_metadata_url == "" ? 0 : 1

  user_pool_id  = aws_cognito_user_pool.cms.id
  provider_name = "IdentityCenter"
  provider_type = "SAML"

  provider_details = {
    MetadataURL = var.saml_metadata_url
    IDPSignout  = "true"
  }

  # Only email. The CMS has no notion of groups: the first person through is created at EDITOR and
  # promotion is a separate deliberate act, so there is nothing else to map.
  attribute_mapping = {
    email = "email"
  }

  # Deleting this locks every editor out, and the count above makes that one forgotten -var away:
  # an empty saml_metadata_url reads as "this should not exist". A plan proposed exactly that on
  # 2026-08-31. Removing the CMS on purpose now means editing this block first, which is the point.
  lifecycle {
    prevent_destroy = true
  }
}

resource "aws_cognito_user_pool_client" "cms" {
  name         = "bloxswaps-${var.environment}-cms-alb"
  user_pool_id = aws_cognito_user_pool.cms.id

  generate_secret                      = true
  allowed_oauth_flows                  = ["code"]
  allowed_oauth_flows_user_pool_client = true
  allowed_oauth_scopes                 = ["openid", "email", "profile"]
  supported_identity_providers         = aws_cognito_identity_provider.identity_center[*].provider_name

  # The ALB always completes the code exchange on this path, so it is the only callback worth allowing
  callback_urls = ["https://${var.domain_name}/oauth2/idpresponse"]
}

# =========================================
# Network
# =========================================

resource "aws_security_group" "alb" {
  name        = "bloxswaps-${var.environment}-cms-alb-sg"
  description = "Allow HTTP/HTTPS from the internet"

  vpc_id = var.vpc_id

  tags = {
    Name = "bloxswaps-${var.environment}-cms-alb-sg"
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
  description       = "Allow ALB to CMS targets"
}

# The only ingress is from the load balancer, and that is what makes trusting the
# x-amzn-oidc-data assertion sound. An origin that can be reached directly lets anyone set that
# header themselves and walk in as whoever they like.
resource "aws_security_group" "cms" {
  name        = "bloxswaps-${var.environment}-cms-fargate-sg"
  description = "Allow traffic from ALB"

  vpc_id = var.vpc_id

  tags = {
    Name = "bloxswaps-${var.environment}-cms-fargate-sg"
  }
}

resource "aws_vpc_security_group_ingress_rule" "cms_from_alb" {
  security_group_id            = aws_security_group.cms.id
  referenced_security_group_id = aws_security_group.alb.id
  from_port                    = var.port
  to_port                      = var.port
  ip_protocol                  = "tcp"
  description                  = "Allow traffic from ALB"
}

resource "aws_vpc_security_group_egress_rule" "cms_outbound" {
  security_group_id = aws_security_group.cms.id
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1"
  # No apostrophes: AWS rejects them in security group rule descriptions
  description = "RDS, S3, the public site, and the load balancer signing keys"
}

# =========================================
# Load balancer
# =========================================

module "alb" {
  source  = "terraform-aws-modules/alb/aws"
  version = "10.3.0"

  name    = "bloxswaps-${var.environment}-cms-alb"
  vpc_id  = var.vpc_id
  subnets = var.public_subnets

  security_groups            = [aws_security_group.alb.id]
  enable_deletion_protection = var.environment == "production"

  listeners = {
    cms-http-https-redirect = {
      port     = 80
      protocol = "HTTP"
      redirect = {
        port        = "443"
        protocol    = "HTTPS"
        status_code = "HTTP_301"
      }
    }
    cms-https = {
      port            = 443
      protocol        = "HTTPS"
      certificate_arn = var.certificate_arn

      # The default action for everything the rules below do not claim: authenticate, then forward
      authenticate_cognito = {
        on_unauthenticated_request = "authenticate"
        scope                      = "openid email profile"
        session_cookie_name        = "bloxswaps-${var.environment}-cms-session"
        session_timeout            = 43200
        user_pool_arn              = aws_cognito_user_pool.cms.arn
        user_pool_client_id        = aws_cognito_user_pool_client.cms.id
        user_pool_domain           = aws_cognito_user_pool_domain.cms.domain
      }
      forward = {
        target_group_key = "cms-tg"
      }

      rules = {
        # The eleven GET /content/* endpoints are the public read contract apps/web consumes
        # anonymously. This rule forwards with no authenticate action, so it skips Cognito — the
        # listener's default would otherwise bounce the website to a sign-in page and the blog
        # would go dark. Evaluated before the default because rules always are.
        content-public = {
          priority = 100

          # A bare forward. The action carries no authenticate_cognito block, and that absence is
          # what makes the rule public — the module emits one action block per non-null key.
          actions = [
            {
              forward = {
                target_group_key = "cms-tg"
              }
            }
          ]

          conditions = [
            {
              path_pattern = {
                values = ["/content/*"]
              }
            }
          ]
        }
      }
    }
  }

  target_groups = {
    cms-tg = {
      name              = "bloxswaps-${var.environment}-cms-tg"
      protocol          = "HTTP"
      target_type       = "ip"
      port              = var.port
      create_attachment = false

      # Health checks reach the target past the listener's Cognito action, so this route is unauthenticated
      health_check = {
        enabled             = true
        path                = "/healthz"
        matcher             = "200"
        interval            = 30
        timeout             = 5
        healthy_threshold   = 2
        unhealthy_threshold = 2
      }

      deregistration_delay = 10
    }
  }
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
      effect  = "Allow"
      actions = ["secretsmanager:GetSecretValue"]
      # Both: the revalidate secret is ours, and the database credentials come straight from the RDS
      # managed secret so a rotation never leaves a stale copy behind. ECS reads both at task start,
      # so a missing grant here stops the task placing at all rather than failing at runtime.
      resources = [
        aws_secretsmanager_secret.cms_secret.arn,
        var.db_secret_arn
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
      target_group_arn = module.alb.target_groups["cms-tg"].arn
      container_name   = "bloxswaps-${var.environment}-cms-container"
      container_port   = var.port
    }
  }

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
      # WEB_APP_URL is appended only when set: the app validates it as a URL, and an empty string is
      # present-but-invalid rather than absent, which fails env validation at module load and 500s
      # every page that imports it.
      environment = concat(
        [
          { name = "PORT", value = tostring(var.port) },
          { name = "AWS_REGION", value = var.region },
          # Which load balancer to trust. Every ALB in a region signs with keys served from the same
          # endpoint, so without this any of them could mint an assertion the app would accept.
          { name = "AUTH_ALB_ARN", value = module.alb.arn },
          { name = "S3_BUCKET", value = var.s3_bucket },
          { name = "S3_PUBLIC_URL", value = var.s3_public_url },
          # The entrypoint builds CMS_DATABASE_URL from these and the rotating credentials above.
          { name = "DB_HOST", value = var.db_address },
          { name = "DB_PORT", value = tostring(var.db_port) },
          { name = "DB_NAME", value = var.db_name }
        ],
        var.web_app_url == "" ? [] : [{ name = "WEB_APP_URL", value = var.web_app_url }]
      )

      secrets = [
        {
          name      = "DB_USERNAME"
          valueFrom = "${var.db_secret_arn}:username::"
        },
        {
          name      = "DB_PASSWORD"
          valueFrom = "${var.db_secret_arn}:password::"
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
  }
}
