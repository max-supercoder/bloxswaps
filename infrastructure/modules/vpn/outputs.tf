output "vpn_sg_id" {
  description = "The ID of the VPN Security Group (add this to DB ingress)"
  value       = aws_security_group.vpn.id
}

output "vpn_public_ip" {
  description = "The static public IP of the VPN instance"
  value       = aws_eip.vpn.public_ip
}
