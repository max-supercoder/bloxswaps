output "proxy_secret_arn" {
  description = "The proxy secret ARN"
  value       = aws_secretsmanager_secret.proxy_secret.arn
}
