output "redis_address" {
  description = "The hostname of the Redis node"
  value       = aws_elasticache_cluster.redis.cache_nodes[0].address
}

output "redis_port" {
  description = "The listening port"
  value       = aws_elasticache_cluster.redis.cache_nodes[0].port
}
