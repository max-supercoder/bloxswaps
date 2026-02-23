# Bloxswaps

## Local Development

### Prerequisites

- [Node.js](https://nodejs.org/) ≥ 18
- [pnpm](https://pnpm.io/) 9
- [Docker](https://www.docker.com/)

### 1. Install dependencies

```bash
pnpm install
```

### 2. Start local infrastructure

```bash
pnpm db:start:dev
```

This starts all local services defined in `compose.dev.yaml` (currently PostgreSQL 17 on port `5432`).

To stop them:

```bash
pnpm db:stop:dev
```

### 3. App-specific setup

- [apps/api/README.md](apps/api/README.md) — API environment and dev server
- [packages/database/README.md](packages/database/README.md) — migrations and seeding
