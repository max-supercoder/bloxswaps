# Proxy

An HTTP proxy service that routes requests to Roblox APIs through a pool of residential proxies fetched from the Webshare API. Supports sticky sessions for CSRF token flows and round-robin rotation for general traffic.

## Setup

### 1. Configure environment variables

```bash
cp .env.example .env
```

Set `WEBSHARE_API_TOKEN` to your Webshare API token. The other defaults are fine for local development.

### 2. Start the dev server

From the repo root:

```bash
pnpm dev:proxy
```

Or from this directory:

```bash
pnpm start:dev
```

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `WEBSHARE_API_TOKEN` | Yes | | Webshare API token for fetching proxy IPs |
| `KEY` | Yes | | API key clients must send in the `proxykey` header |
| `PROXY_COUNTRY` | No | `CA` | Default country code when `x-country` header is not sent |
| `PROXY_REFRESH_INTERVAL` | No | `300000` | How often to re-fetch the proxy list from Webshare (ms) |
| `TIMEOUT` | No | `120000` | Request timeout (ms) |
| `RETRIES` | No | `3` | Max retry attempts per request |
| `PORT` | No | `3000` | Server port |
