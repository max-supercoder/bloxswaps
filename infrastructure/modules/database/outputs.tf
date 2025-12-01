output "db_address" {
  description = "The hostname of the RDS isntance (no port)"
  value       = module.db.db_instance_address
}

output "db_port" {
  description = "The listening port"
  value       = module.db.db_instance_port
}

output "db_name" {
  description = "The name of the database"
  value       = module.db.db_instance_name
}

output "db_sg_id" {
  description = "The DB security group ID"
  value       = aws_security_group.db.id
}

output "db_secret_arn" {
  description = "The ARN of the AWS-managed secret containing the password"
  value       = module.db.db_instance_master_user_secret_arn
}

output "db_engine" {
  description = "The engine of the DB"
  value       = module.db.db_instance_engine
}
