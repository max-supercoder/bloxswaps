output "grafana_sg_id" {
  description = "Grafana Security Group ID"
  value       = aws_security_group.grafana.id
}
