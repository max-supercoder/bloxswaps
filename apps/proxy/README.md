# Proxy

An HTTP proxy service that routes requests to Roblox APIs through a pool of residential proxies. Uses Webshare for general traffic with round-robin rotation and sticky sessions, and ZenRows as a fallback for auth endpoints and geo-rotation on CSRF flows.

Webshare traffic connects through the backbone endpoint (`p.webshare.io`) rather than raw exit IPs, so proxy-list refreshes and IP replacements never strand the pool on a dead address — each slot's dedicated port routes to a sticky residential IP that Webshare swaps underneath.

## Setup

### 1. Configure environment variables

```bash
cp .env.example .env
```

Set `WEBSHARE_API_TOKEN` to your Webshare API token. Set `PROXY_KEY` to a shared secret that clients must send in the `proxykey` header. The other defaults are fine for local development.

### 2. Start the dev server

From the repo root:

```bash
pnpm dev:proxy
```

Or from this directory:

```bash
pnpm dev
```

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `WEBSHARE_API_TOKEN` | Yes | | Webshare API token for fetching the backbone proxy slot list |
| `PROXY_KEY` | Yes | | Shared secret clients must send in the `proxykey` header |
| `PROXY_COUNTRY` | No | `CA` | Default country code when `x-country` header is not sent |
| `PROXY_REFRESH_INTERVAL` | No | `300000` | How often to re-fetch the proxy list from Webshare (ms) |
| `TIMEOUT` | No | `120000` | Request timeout (ms) |
| `RETRIES` | No | `10` | Max retry attempts per Webshare request |
| `PORT` | No | `3000` | Server port |
| `DISCORD_WEBHOOK_URL` | No | | Webhook URL for dead proxy alerts |
| `ZENROWS_USER` | No | | ZenRows proxy username |
| `ZENROWS_PASS` | No | | ZenRows proxy password (geo suffix appended at runtime) |
| `ZENROWS_HOST` | No | `superproxy.zenrows.com` | ZenRows proxy host |
| `ZENROWS_PORT` | No | `1337` | ZenRows proxy port |
