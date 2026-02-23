# Database

A PostgreSQL database that serves as the primary data store for the platform. Both the backend API and the bots interact with it via a shared Prisma client generated from this package.

## Setup

### 1. Configure environment variables

```bash
cp .env.example .env
```

The defaults match the local Docker database — no changes needed for local development.

### 2. Run migrations

```bash
pnpm db:migrate
```

After running migrations, re-run `pnpm install`. This rebuilds the generated Prisma client and its TypeScript types, ensuring all packages that depend on `@bloxswaps/database` (such as the API) pick up the latest schema changes.

```bash
pnpm install
```

### 3. Seed item data

Populates the database with default MM2 item data (names, rarities, asset IDs, etc.), which is required for prices to be scraped, trades to be created, and so on.

The seed script must be run from within the `scripts/` directory, as it resolves the data file relative to the working directory:

```bash
cd scripts && node seedItemDetails.js
```

If you make changes to `scripts/seedItemDetails.ts`, recompile it before running:

```bash
pnpm db:build-scripts
```
