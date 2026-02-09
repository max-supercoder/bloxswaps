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
      values   = ["repo:${var.github_org}/${var.github_repo}:ref:refs/heads/main"]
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
