# API

A NestJS REST API that serves as the backend for the platform, handling requests from the frontend and coordinating with the database.

## Setup

### 1. Configure environment variables

```bash
cp .env.example .env
```

The defaults match the local Docker database — no changes needed for local development.

### 2. Start the dev server

From the repo root:

```bash
pnpm dev:api
```

Or from this directory:

```bash
pnpm start:dev
```
