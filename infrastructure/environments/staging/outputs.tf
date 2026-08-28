# Needed to create the Identity Center application between the two applies — see
# apps/cms/README.md § Deploying. The application posts its SAML assertion to the ACS URL and
# addresses it to the entity ID, and neither exists until the first apply has created the pool.

output "cms_cognito_acs_url" {
  description = "Cognito's SAML assertion consumer URL for the Identity Center application"
  value       = module.cms.cms_cognito_acs_url
}

output "cms_cognito_entity_id" {
  description = "Cognito's SAML entity ID (audience URI) for the Identity Center application"
  value       = module.cms.cms_cognito_entity_id
}

output "cms_alb_dns_name" {
  description = "The load balancer's DNS name, which cms_domain_name points at"
  value       = module.cms.cms_alb_dns_name
}
