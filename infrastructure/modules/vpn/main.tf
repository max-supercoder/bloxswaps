resource "aws_security_group" "vpn" {
  name        = "bloxswaps-${var.environment}-vpn-sg"
  description = "Allow SSH and OpenVPN traffic"
  vpc_id      = var.vpc_id

  tags = {
    Name = "bloxswaps-${var.environment}-vpn-sg"
  }
}

resource "aws_vpc_security_group_ingress_rule" "vpn_ssh" {
  security_group_id = aws_security_group.vpn.id
  cidr_ipv4         = var.allowed_ssh_cidr
  from_port         = 22
  to_port           = 22
  ip_protocol       = "tcp"
  description       = "Allow SSH from authorized IPs"
}

resource "aws_vpc_security_group_ingress_rule" "vpn_openvpn" {
  security_group_id = aws_security_group.vpn.id
  cidr_ipv4         = "0.0.0.0/0"
  from_port         = 1194
  to_port           = 1194
  ip_protocol       = "udp"
  description       = "Allow OpenVPN UDP traffic"
}

resource "aws_vpc_security_group_egress_rule" "vpn_outbound" {
  security_group_id = aws_security_group.vpn.id
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1"
  description       = "Allow all outbound traffic"
}

data "aws_ami" "amazon_linux" {
  most_recent = true
  owners      = ["amazon"]

  filter {
    name   = "name"
    values = ["al2023-ami-2023.*-x86_64"]
  }
}

resource "aws_instance" "vpn" {
  ami           = data.aws_ami.amazon_linux.id
  instance_type = "t4g.micro"

  subnet_id                   = var.public_subnet
  key_name                    = var.ssh_key_name
  vpc_security_group_ids      = [aws_security_group.vpn.id]
  associate_public_ip_address = true

  user_data = <<-EOF
              #!/bin/bash
              dnf update -y
              dnf install -y docker
              systemctl start docker
              systemctl enable docker
              usermod -aG docker ec2-user

              docker pull kylemanna/openvpn
              docker volume create --name ovpn-data

              # 'ovpn' is now the command for running any of the OVPN config commands in docker once SSHd in
              echo "alias ovpn='docker run -v ovpn-data:/etc/openvpn --rm -it kylemanna/openvpn'" >> /home/ec2-user/.bashrc
              # Set environment as a permanent env var for when generating 
              echo "export ENVIRONMENT=${var.environment}" >> /home/ec2-user/.bashrc
              EOF

  tags = {
    Name = "bloxswaps-${var.environment}-vpn"
  }
}

resource "aws_eip" "vpn" {
  instance = aws_instance.vpn.id
  domain   = "vpc"

  tags = {
    Name = "bloxswaps-${var.environment}-vpn-eip"
  }
}
