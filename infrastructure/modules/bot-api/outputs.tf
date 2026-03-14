output "bot_api_sg_id" {
  description = "The Security Group ID of the bot API ECS tasks"
  value       = aws_security_group.bot_api.id
}
