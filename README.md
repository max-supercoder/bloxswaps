# Bloxswaps

## Local Development

### Prerequisites

- [Node.js](https://nodejs.org/) v22.15.0 (use [nvm](https://github.com/nvm-sh/nvm): `nvm use`)
- [pnpm](https://pnpm.io/) 9
- [Docker](https://www.docker.com/)

### 1. Install dependencies

```bash
pnpm install
```

### 2. Start local infrastructure

```bash
pnpm infra:up
```

This starts all local services defined in `compose.dev.yaml` (PostgreSQL 17 on port `5432`, Redis on port `6379`).

To stop them:

```bash
pnpm infra:down
```

### App-specific setup

- [apps/api/README.md](apps/api/README.md) — API environment and dev server
- [packages/database/README.md](packages/database/README.md) — migrations and seeding

## Linting

```bash
pnpm lint
```

To auto-fix:

```bash
pnpm lint:fix
```
