## Configuring and starting the VPN after first deployment

### 0. SSH in

SSH into the instance using the key for the specific environment that can be found in S3

### 1. Configure (Replace with the Real IP/CIDR)

- Replace `1.2.3.4` with the VPN public IP
- Replace `10.0.0.0` with VPC CIDR

```sh
ovpn ovpn_genconfig -u udp://1.2.3.4 -N -d -p "route 10.0.0.0 255.255.0.0"
```

### 2. Init (Type the password here)

```sh
ovpn ovpn_initpki
```

### 3. Start

```sh
docker run -v ovpn-data:/etc/openvpn -d -p 1194:1194/udp --cap-add=NET_ADMIN --restart=always --name openvpn kylemanna/openvpn
```

## Creating a new VPN cert

### 0. SSH in

SSH into the instance using the key for the specific environment that can be found in S3

### 1. Export variables

The `ENVIRONMENT` variable is default present already in the instance.

```sh
export NAME=<Lowercase name with first and last separated by a hyphen e.g. jane-doe>
```

### 2. Generate configuration

```sh
ovpn easyrsa build-client-full ${NAME}-${ENVIRONMENT} nopass
```

### 3. Export configuration to a file

```sh
ovpn ovpn_getclient ${NAME}-${ENVIRONMENT} > ${NAME}-${ENVIRONMENT}.ovpn
```

### 4. Export to `.ovpn` file for user to machine

```sh
scp -i path/to/key.pem ec2-user@<VPN_IP>:~/${NAME}-${ENVIRONMENT}.ovpn .
```
