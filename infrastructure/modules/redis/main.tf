resource "aws_security_group" "redis" {
  name        = "bloxswaps-${var.environment}-redis-sg"
  description = "Allow inbound traffic to Redis from client services"
  vpc_id      = var.vpc_id

  tags = {
    Name = "bloxswaps-${var.environment}-redis-sg"
  }
}

resource "aws_vpc_security_group_ingress_rule" "redis_from_clients" {
  for_each = var.client_sg_ids

  security_group_id            = aws_security_group.redis.id
  referenced_security_group_id = each.value
  from_port                    = 6379
  to_port                      = 6379
  ip_protocol                  = "tcp"
  description                  = "Allow Redis access from client service"
}

resource "aws_elasticache_subnet_group" "redis" {
  name       = "bloxswaps-${var.environment}-redis"
  subnet_ids = var.private_subnets
}

resource "aws_elasticache_cluster" "redis" {
  cluster_id           = "bloxswaps-${var.environment}-redis"
  engine               = "redis"
  node_type            = var.node_type
  num_cache_nodes      = 1
  apply_immediately    = true
  parameter_group_name = "default.redis7"
  engine_version       = "7.1"
  port                 = 6379

  subnet_group_name  = aws_elasticache_subnet_group.redis.name
  security_group_ids = [aws_security_group.redis.id]

  snapshot_retention_limit = 0

  tags = {
    Name = "bloxswaps-${var.environment}-redis"
  }
}
