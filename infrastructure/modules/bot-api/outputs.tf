output "bot_api_sg_id" {
  description = "The Security Group ID of the bot API ECS tasks"
  value       = aws_security_group.bot_api.id
}

output "bot_api_secret_arn" {
  description = "The bot API secret ARN"
  value       = aws_secretsmanager_secret.bot_api_secret.arn
}
