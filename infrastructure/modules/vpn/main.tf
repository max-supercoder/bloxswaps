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

data "aws_ami" "ubuntu" {
  most_recent = true
  owners      = ["099720109477"]

  filter {
    name   = "name"
    values = ["ubuntu/images/hvm-ssd-gp3/ubuntu-noble-24.04-arm64-server-*"]
  }
}

resource "aws_instance" "vpn" {
  ami           = data.aws_ami.ubuntu.id
  instance_type = "t4g.micro"

  subnet_id                   = var.public_subnet
  key_name                    = var.ssh_key_name
  vpc_security_group_ids      = [aws_security_group.vpn.id]
  associate_public_ip_address = true

  source_dest_check           = false
  user_data_replace_on_change = true

  user_data = <<-EOF
              #!/bin/bash
              set -e
              
              # 1. PREP & INSTALL
              while fuser /var/lib/dpkg/lock >/dev/null 2>&1; do sleep 5; done
              while fuser /var/lib/apt/lists/lock >/dev/null 2>&1; do sleep 5; done

              export DEBIAN_FRONTEND=noninteractive
              PUBLIC_IP="${aws_eip.vpn.public_ip}"
              
              echo "iptables-persistent iptables-persistent/autosave_v4 boolean true" | debconf-set-selections
              echo "iptables-persistent iptables-persistent/autosave_v6 boolean true" | debconf-set-selections
              
              apt-get update
              apt-get install -y openvpn easy-rsa iptables-persistent

              # 2. EASYRSA SETUP
              OPENVPN_DIR="/etc/openvpn"
              EASYRSA_DIR="/etc/openvpn/easy-rsa"
              
              mkdir -p $EASYRSA_DIR
              cp -r /usr/share/easy-rsa/* $EASYRSA_DIR/
              chmod 700 $EASYRSA_DIR
              cd $EASYRSA_DIR

              # FIXED: Removed EASYRSA_REQ_CN from here to prevent 'build-server-full' conflict
              cat > vars <<VARS
              set_var EASYRSA_BATCH "1"
              set_var EASYRSA_DN "cn_only"
              set_var EASYRSA_ALGO "ec"
              set_var EASYRSA_CURVE "secp384r1"
              set_var EASYRSA_SSL_CONF "$EASYRSA_DIR/openssl-easyrsa.cnf"
              VARS

              # Initialize PKI
              ./easyrsa init-pki

              # FIXED: Pass the CN explicitly ONLY for the CA generation
              EASYRSA_REQ_CN="BloxSwaps-VPN CA" ./easyrsa build-ca nopass

              # Build Server Cert (Uses "server" as CN automatically)
              ./easyrsa build-server-full server nopass
              
              # Gen Diffie-Hellman & TLS key
              ./easyrsa gen-dh
              openvpn --genkey secret ta.key

              # Copy keys
              cp pki/ca.crt pki/private/server.key pki/issued/server.crt pki/dh.pem ta.key $OPENVPN_DIR/

              # 3. SERVER CONFIG
              cat > $OPENVPN_DIR/server.conf <<CONFIG
              port 1194
              proto udp
              dev tun
              ca ca.crt
              cert server.crt
              key server.key
              dh dh.pem
              tls-crypt ta.key
              topology subnet
              server 10.8.0.0 255.255.255.0
              push "redirect-gateway def1 bypass-dhcp"
              push "dhcp-option DNS 8.8.8.8"
              push "dhcp-option DNS 8.8.4.4"
              keepalive 10 120
              cipher AES-256-GCM
              auth SHA256
              user nobody
              group nogroup
              persist-key
              persist-tun
              verb 3
              explicit-exit-notify 1
              CONFIG

              # 4. NETWORKING & NAT
              sed -i 's/#net.ipv4.ip_forward=1/net.ipv4.ip_forward=1/' /etc/sysctl.conf
              sysctl -p

              # Interface Check
              DEFAULT_IF="ens5"
              if ! ip link show "$DEFAULT_IF" > /dev/null 2>&1; then
                  DEFAULT_IF=$(ip -o -4 route show to default | awk '{print $5}')
              fi
              
              iptables -t nat -A POSTROUTING -s 10.8.0.0/24 -o $DEFAULT_IF -j MASQUERADE
              netfilter-persistent save

              systemctl enable openvpn@server
              systemctl start openvpn@server

              # 5. CREATE USER SCRIPT
              cat > /usr/local/bin/create_vpn_user <<SCRIPT
              #!/bin/bash
              if [ -z "\$1" ]; then
                  echo "Usage: sudo create_vpn_user <username>"
                  exit 1
              fi
              
              CLIENT="\$1"
              EASYRSA_DIR="/etc/openvpn/easy-rsa"
              OUTPUT_DIR="/home/ubuntu"
              
              cd \$EASYRSA_DIR
              
              # Build Client Cert
              ./easyrsa build-client-full \$CLIENT nopass
              
              # Generate OVPN File
              cat > \$OUTPUT_DIR/\$CLIENT.ovpn <<OVPNEOF
              client
              dev tun
              proto udp
              remote ${aws_eip.vpn.public_ip} 1194
              resolv-retry infinite
              nobind
              persist-key
              persist-tun
              remote-cert-tls server
              cipher AES-256-GCM
              auth SHA256
              verb 3
              <ca>
              \$(cat \$EASYRSA_DIR/pki/ca.crt)
              </ca>
              <cert>
              \$(cat \$EASYRSA_DIR/pki/issued/\$CLIENT.crt)
              </cert>
              <key>
              \$(cat \$EASYRSA_DIR/pki/private/\$CLIENT.key)
              </key>
              <tls-crypt>
              \$(cat /etc/openvpn/ta.key)
              </tls-crypt>
              OVPNEOF
              
              chown ubuntu:ubuntu \$OUTPUT_DIR/\$CLIENT.ovpn
              echo "Created config: \$OUTPUT_DIR/\$CLIENT.ovpn"
              SCRIPT

              chmod +x /usr/local/bin/create_vpn_user
              EOF
  lifecycle {
    ignore_changes = [ami]
  }

  tags = {
    Name = "bloxswaps-${var.environment}-vpn"
  }
}

resource "aws_eip" "vpn" {
  domain = "vpc"
  tags = {
    Name = "bloxswaps-${var.environment}-vpn-eip"
  }
}

resource "aws_eip_association" "vpn" {
  instance_id   = aws_instance.vpn.id
  allocation_id = aws_eip.vpn.id
}
