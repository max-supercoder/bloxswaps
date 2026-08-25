output "cms_sg_id" {
  description = "The Security Group ID of the CMS ECS tasks - egress only, no inbound rule"
  value       = aws_security_group.cms.id
}

output "cms_secret_arn" {
  description = "Secrets Manager secret holding databaseUrl, revalidateSecret and cloudflareTunnelToken"
  value       = aws_secretsmanager_secret.cms_secret.arn
}
