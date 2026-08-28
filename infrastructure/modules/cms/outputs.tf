output "cms_sg_id" {
  description = "The Security Group ID of the CMS ECS tasks - reachable only from the ALB"
  value       = aws_security_group.cms.id
}

output "cms_secret_arn" {
  description = "Secrets Manager secret holding databaseUrl and revalidateSecret"
  value       = aws_secretsmanager_secret.cms_secret.arn
}

output "cms_alb_dns_name" {
  description = "The load balancer's DNS name, which the CMS hostname points at"
  value       = module.alb.dns_name
}

# Needed to create the Identity Center application on the second apply — it is the ACS URL the
# application posts the SAML assertion back to.
output "cms_cognito_acs_url" {
  description = "Cognito's SAML assertion consumer URL for the Identity Center application"
  value       = "https://${aws_cognito_user_pool_domain.cms.domain}.auth.${var.region}.amazoncognito.com/saml2/idpresponse"
}

# The audience the Identity Center application must be given, alongside the ACS URL above.
output "cms_cognito_entity_id" {
  description = "Cognito's SAML entity ID (audience URI) for the Identity Center application"
  value       = "urn:amazon:cognito:sp:${aws_cognito_user_pool.cms.id}"
}
