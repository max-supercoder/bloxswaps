output "botops_sg_id" {
  description = "The Security Group ID of the botops ECS tasks"
  value       = aws_security_group.botops.id
}

output "botops_alb_arn" {
  description = "The ARN of the botops ALB"
  value       = module.alb.arn
}

output "botops_alb_dns_name" {
  description = "The DNS name of the botops ALB"
  value       = module.alb.dns_name
}
