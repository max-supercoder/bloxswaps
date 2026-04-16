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
pnpm migrate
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
pnpm build:scripts
```

### 4. Backfill historical prices (one-time)

Imports historical price data from mm2values.com (2017–2020) into the `price` table, tagged with `source = MM2VALUES_WAYBACK`. The source CSV is checked in at `scripts/data/mm2values/export.csv`.

Run a dry-run first to see which items match:

```bash
cd packages/database
npx tsx scripts/backfills/mm2values.ts --dry-run
```

Then run the actual import:

```bash
npx tsx scripts/backfills/mm2values.ts
```

The script is idempotent — re-running it skips already-imported records. Items that can't be uniquely matched to the DB are logged and skipped.

### 5. Fetch historical prices from roskins.gg (one-time)

Step 1 of a two-step backfill that fills the pre-BloxSwaps historical gap from roskins.gg. This script **only fetches and stores raw JSON on disk** — no database writes. A separate follow-up script normalizes the raw files, fuzzy-matches them to `ItemDetails`, and inserts into the `price` table tagged with `source = ROSKINS_SCRAPE`.

```bash
cd packages/database
npx tsx scripts/backfills/fetchRoskinsHistory.ts
```

It hits `roskins.gg/api/items` for the full catalog (~879 MM2 items), then `price-history?range=all` for each one, writing raw responses to `scripts/data/roskins/fetch/raw/<code>.json`. Requests are sequential with 500–1500 ms jittered delay and retry/backoff on `429`/`5xx` to avoid rate-limiting. A full run takes ~15–25 min.

Progress is tracked in `scripts/data/roskins/fetch/fetch-state.json` — the script is resumable, so it's safe to Ctrl-C and re-run. A post-run `summary.json` reports counts, date coverage, and any failed codes.

Flags:
- `--limit=N` — fetch only the first N items (smoke-test).
- `--code=<code>` — fetch a single item (debug / retry a failure).
- `--force` — ignore checkpoint and re-fetch everything.

Once the fetch is done, consolidate the per-item raw files into a single committable JSON:

```bash
npx tsx scripts/backfills/consolidateRoskinsRaw.ts
```

This writes `scripts/data/roskins/roskins-history.json` (shape: `{ [code]: { item, history } }` — item metadata from the items list merged with that item's price history). This is the **only** file committed; local fetch scratch lives under `scripts/data/roskins/fetch/` and is gitignored.

Once consolidated and committed, the `scripts/data/roskins/fetch/` directory can be deleted — it's all regeneratable from the API.
