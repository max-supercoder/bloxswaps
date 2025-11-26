output "api_security_group_id" {
  description = "The Security Group ID of the ECS Tasks"
  value       = aws_security_group.api.id
}

output "ecr_repository_url" {
  description = "The URL of the ECR repository (needed for CI/CD)"
  value       = aws_ecr_repository.ecr.repository_url
}

output "alb_dns_name" {
  description = "The Public URL of the Load Balancer"
  value       = module.alb.dns_name
}
