resource "aws_iam_openid_connect_provider" "github" {
  url            = "https://token.actions.githubusercontent.com"
  client_id_list = ["sts.amazonaws.com"]
}

data "aws_iam_policy_document" "github_assume_role_policy" {
  statement {
    actions = ["sts:AssumeRoleWithWebIdentity"]
    effect  = "Allow"

    principals {
      type        = "Federated"
      identifiers = [aws_iam_openid_connect_provider.github.arn]
    }

    condition {
      test     = "StringLike"
      variable = "token.actions.githubusercontent.com:sub"
      values   = ["repo:${var.github_org}/${var.github_repo}:*"]
    }

    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:aud"
      values   = ["sts.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "global_terraform" {
  name               = "GithubActionsBloxswapsGlobalTerraform"
  description        = "Admin role for GitHub Actions to manage Bloxswaps global terraform infra"
  assume_role_policy = data.aws_iam_policy_document.github_assume_role_policy.json
}

resource "aws_iam_role_policy_attachment" "global_admin" {
  role       = aws_iam_role.global_terraform.name
  policy_arn = "arn:aws:iam::aws:policy/AdministratorAccess"
}

resource "aws_iam_role" "production_terraform" {
  name               = "GithubActionsBloxswapsProductionTerraform"
  description        = "Admin role for GitHub Actions to manage Bloxswaps production terraform infra"
  assume_role_policy = data.aws_iam_policy_document.github_assume_role_policy.json
}

resource "aws_iam_role_policy_attachment" "production_admin" {
  role       = aws_iam_role.production_terraform.name
  policy_arn = "arn:aws:iam::aws:policy/AdministratorAccess"
}

data "aws_iam_policy_document" "migrations" {
  statement {
    sid    = "GetDBSecret"
    effect = "Allow"
    actions = [
      "secretsmanager:GetSecretValue",
    ]

    resources = [
      "arn:aws:secretsmanager:us-east-2:${var.account_id}:secret:rds!db-*",
    ]
  }

  statement {
    sid    = "FindVPNInstance"
    effect = "Allow"
    actions = [
      "rds:DescribeDBInstances",
      "ec2:DescribeInstances"
    ]

    resources = ["*"]
  }
}

resource "aws_iam_policy" "bloxswaps_migrations" {
  name        = "BloxswapsMigrations"
  description = "Allow reading DB secrets and finding VPN instance"
  policy      = data.aws_iam_policy_document.migrations.json
}

resource "aws_iam_role" "production_migrations" {
  name               = "GithubActionsBloxswapsProductionMigrations"
  description        = "Role for GitHub Actions to run DB migrations via VPN"
  assume_role_policy = data.aws_iam_policy_document.github_assume_role_policy.json
}

resource "aws_iam_role_policy_attachment" "production_migrations" {
  role       = aws_iam_role.production_migrations.name
  policy_arn = aws_iam_policy.bloxswaps_migrations.arn
}


resource "aws_iam_role" "production_api_deploy" {
  name               = "GithubActionsBloxswapsProductionDeploy"
  description        = "Role for GitHub Actions to build and deploy API"
  assume_role_policy = data.aws_iam_policy_document.github_assume_role_policy.json
}

data "aws_iam_policy_document" "production_api_deploy" {
  statement {
    sid    = "ECRPush"
    effect = "Allow"
    actions = [
      "ecr:GetAuthorizationToken",
      "ecr:BatchCheckLayerAvailability",
      "ecr:GetDownloadUrlForLayer",
      "ecr:InitiateLayerUpload",
      "ecr:UploadLayerPart",
      "ecr:CompleteLayerUpload",
      "ecr:PutImage"
    ]
    resources = ["*"]
  }

  statement {
    sid    = "ECSUpdate"
    effect = "Allow"
    actions = [
      "ecs:UpdateService",
      "ecs:DescribeServices",
      "ecs:RegisterTaskDefinition",
      "ecs:DescribeTaskDefinition"
    ]
    resources = ["*"]
  }

  statement {
    sid    = "PassECSRoles"
    effect = "Allow"
    actions = [
      "iam:PassRole"
    ]
    resources = [
      "arn:aws:iam::${var.account_id}:role/bloxswaps-production-api-service*"
    ]
    condition {
      test     = "StringLike"
      variable = "iam:PassedToService"
      values   = ["ecs-tasks.amazonaws.com"]
    }
  }
}

resource "aws_iam_policy" "production_api_deploy" {
  name        = "BloxswapsProductionDeployPolicy"
  description = "Permissions to build and deploy API"
  policy      = data.aws_iam_policy_document.production_api_deploy.json
}

resource "aws_iam_role_policy_attachment" "production_api_deploy" {
  role       = aws_iam_role.production_api_deploy.name
  policy_arn = aws_iam_policy.production_api_deploy.arn
}


resource "aws_iam_role" "production_proxy_deploy" {
  name        = "GithubActionsBloxswapsProductionProxyDeploy"
  description = "Role for GitHub Actions to build and deploy Proxy"

  assume_role_policy = data.aws_iam_policy_document.github_assume_role_policy.json
}

data "aws_iam_policy_document" "production_proxy_deploy" {
  statement {
    sid    = "ECRPush"
    effect = "Allow"
    actions = [
      "ecr:GetAuthorizationToken",
      "ecr:BatchCheckLayerAvailability",
      "ecr:GetDownloadUrlForLayer",
      "ecr:InitiateLayerUpload",
      "ecr:UploadLayerPart",
      "ecr:CompleteLayerUpload",
      "ecr:PutImage"
    ]
    resources = ["*"]
  }

  statement {
    sid    = "ECSUpdate"
    effect = "Allow"
    actions = [
      "ecs:UpdateService",
      "ecs:DescribeServices",
      "ecs:RegisterTaskDefinition",
      "ecs:DescribeTaskDefinition"
    ]
    resources = ["*"]
  }

  statement {
    sid    = "PassECSRoles"
    effect = "Allow"
    actions = [
      "iam:PassRole"
    ]
    resources = [
      "arn:aws:iam::${var.account_id}:role/bloxswaps-production-proxy-service*"
    ]
    condition {
      test     = "StringLike"
      variable = "iam:PassedToService"
      values   = ["ecs-tasks.amazonaws.com"]
    }
  }
}

resource "aws_iam_policy" "production_proxy_deploy" {
  name        = "BloxswapsProductionProxyDeployPolicy"
  description = "Permissions to build and deploy the Proxy"
  policy      = data.aws_iam_policy_document.production_proxy_deploy.json
}

resource "aws_iam_role_policy_attachment" "production_proxy_deploy" {
  role       = aws_iam_role.production_proxy_deploy.name
  policy_arn = aws_iam_policy.production_proxy_deploy.arn
}
