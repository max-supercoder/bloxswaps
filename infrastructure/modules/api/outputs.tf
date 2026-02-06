output "api_sg_id" {
  description = "The Security Group ID of the ECS Tasks"
  value       = aws_security_group.api.id
}

output "alb_dns_name" {
  description = "The Public URL of the Load Balancer"
  value       = module.alb.dns_name
}
