output "certificate_arn" {
  description = "The ARN of the wildcard certificate"
  value       = aws_acm_certificate.wildcard.arn
}
