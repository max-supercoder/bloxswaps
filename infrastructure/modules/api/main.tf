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

  security_groups = [aws_security_group.alb.id]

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


module "ecs" {
  source  = "terraform-aws-modules/ecs/aws"
  version = "6.10.0"

  cluster_name = "bloxswaps-${var.environment}-cluster"
}
