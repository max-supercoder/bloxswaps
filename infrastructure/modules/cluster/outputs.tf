output "cluster_arn" {
  description = "The ARN of the ECS cluster"
  value       = module.ecs.cluster_arn
}

output "service_discovery_namespace_id" {
  description = "The ID of the Cloud Map namespace"
  value       = aws_service_discovery_private_dns_namespace.internal.id
}
