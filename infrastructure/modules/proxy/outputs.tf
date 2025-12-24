output "ecr_repository_url" {
  description = "The URL of the ECR repository (needed for CI/CD)"
  value       = aws_ecr_repository.ecr.repository_url
}
