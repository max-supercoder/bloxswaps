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

The CSV's `ItemID` column carries the canonical prod `ItemDetails` cuid, so matching is a direct ID lookup — no fuzzy matching. **This means the script only does anything useful against prod or the sim DB** (see step 6); against the dev DB it'll match nothing because dev `ItemDetails` IDs are generated locally during seeding and don't align with prod IDs.

Run a dry-run first to confirm row coverage:

```bash
cd packages/database
npx tsx scripts/backfills/mm2values.ts --dry-run
```

Then run the actual import:

```bash
npx tsx scripts/backfills/mm2values.ts
```

The script is idempotent — re-running it skips price points whose `(itemDetailsId, createdAt)` already exists for `MM2VALUES_WAYBACK`. Rows whose ID isn't in the target DB are logged and skipped (probably items that have been deleted or had their ID rotated since the snapshot).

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

### 6. Backfill historical prices from roskins.gg (one-time)

Step 2 of the roskins backfill: reads the consolidated `roskins-history.json`, fuzzy-matches each roskins item to an `ItemDetails` row, and inserts the price history into the `price` table tagged with `source = ROSKINS_SCRAPE`. Idempotent (skips price points whose `createdAt` already exists for the item) and only inserts points before the BloxSwaps launch (`2025-05-22`).

Always dry-run first to inspect the match report:

```bash
cd packages/database
pnpm tsx scripts/backfills/roskins.ts --dry-run
```

The match report is written to `scripts/data/roskins/backfill-report.json` — one entry per roskins item with the chosen `ItemDetails` and the matching breakdown (or unmatched reason).

When matches look right:

```bash
pnpm tsx scripts/backfills/roskins.ts
```

#### Validating against prod ItemDetails before running on prod

Because `ItemDetails` differs between dev and prod (prod has more items, sometimes different rarities/years), validate matching against a prod-shape DB first. A dedicated `bloxswaps-db-sim` Postgres service (port `5433`) is declared in `compose.dev.yaml` alongside the regular dev DB — `pnpm infra:up` brings it up by default. It sits empty (and effectively idle) until seeded.

```bash
SIM_URL='postgresql://postgres:password@localhost:5433/bloxswaps_sim?schema=public'
DATABASE_URL=$SIM_URL pnpm exec prisma migrate deploy
DATABASE_URL=$SIM_URL pnpm tsx scripts/seedItemDetailsFromProdCsv.ts
DATABASE_URL=$SIM_URL pnpm tsx scripts/backfills/roskins.ts --dry-run
```

`seedItemDetailsFromProdCsv.ts` loads `scripts/data/item-details-prod-snapshot-2026-04-14.csv` (a one-off CSV export of the prod `ItemDetails` table) into an empty DB. It refuses to run if `ItemDetails` already has rows, so it's safe against the dev DB by accident.

Once the sim dry-run looks clean, point `DATABASE_URL` at prod and run the real backfill.

### 7. Local price-data testbed (for feature dev)

The dev DB is intentionally lightweight: it only has the seed `ItemDetails` (no prices, no trades). Any feature that touches `Price` — price analysis, lookup endpoints, charts — needs realistic data to develop against. The sim DB is the right place: it's prod-shape, has ~19k historical price points after both backfills are run, and lives in its own container so you can break it freely.

One-time setup against sim (assumes `pnpm infra:up` has the `bloxswaps-db-sim` container running):

```bash
SIM_URL='postgresql://postgres:password@localhost:5433/bloxswaps_sim?schema=public'
DATABASE_URL=$SIM_URL pnpm exec prisma migrate deploy
DATABASE_URL=$SIM_URL pnpm tsx scripts/seedItemDetailsFromProdCsv.ts
DATABASE_URL=$SIM_URL pnpm tsx scripts/backfills/roskins.ts
DATABASE_URL=$SIM_URL pnpm tsx scripts/backfills/mm2values.ts
```

For ongoing dev work, the easiest thing is to swap `DATABASE_URL` in your `.env` to `$SIM_URL` so every service you start (API, scripts, Prisma Studio) talks to sim without you having to remember a prefix. Flip back when you're done with the price-touching feature.

### 8. Seed item groups (related items)

Populates the `item_group` and `item_group_membership` tables with two categories of groups:

**Phase A — Official MM2 Sets** (88 groups): Hardcoded from [supremevalues.com/mm2/sets](https://supremevalues.com/mm2/sets). Includes all Chroma, Small, Collectible, and semantic Bulk tier sets. Members are specified by `inGameName` — note that Supreme Values display names often differ from our internal names (e.g. "Corrupt" = `Sorry`, "Soul" = `WraithGun`, "Alienbeam" = `UFOKnife`, "Old Glory" = `AmericaSword`).

**Phase B — Pattern-based groups** (112 groups): Auto-detected from item naming conventions:
- **CHROMA** — pairs a base item with its `{Base}Chroma` or `Chroma{Base}` variant
- **COLOR_VARIANT** — groups items sharing a base name with color suffix/prefix (Blue, Bronze, Gold, Silver, Red, Green, Purple, Orange)
- **YEARLY_VARIANT** — groups items matching `{Base}_G_{Year}` or `{Base}_K_{Year}` across years

Items can belong to multiple groups (many-to-many). Official SET groups are protected from admin modification/deletion.

```bash
cd packages/database

# Dry-run (shows groups and unmatched members, no DB writes):
pnpm tsx scripts/backfills/itemGroups.ts --dry-run

# Seed for real:
pnpm tsx scripts/backfills/itemGroups.ts
```

The script is idempotent — groups are upserted by name, memberships use `skipDuplicates`. Re-running is safe.

After seeding, verify related items via the API:

```bash
curl localhost:3000/items/<item-details-id>/related
```

Admin CRUD for item groups (consumed by the admin panel UI):

- `GET /admin/item-groups` — list all groups
- `POST /admin/item-groups` — create a custom group; body: `{ name, type, isPublic, itemIds }`
- `PATCH /admin/item-groups/:id` — update; body: `{ name?, isPublic?, addItemIds?, removeItemIds? }`
- `DELETE /admin/item-groups/:id` — delete (SET groups are protected)

### 9. Seed synthetic trades (for price prediction & charts)

Seeds Trade → BotTrade → TradeItem chains and recent Price rows shaped to produce every prediction badge outcome. Useful for testing the price-prediction endpoint, price-history charts, and trade-volume charts with realistic data over the last 7 days.

Works against any DB (dev or sim). Creates a dedicated seed user (`seed-user-0`) and seed bot (`seed-bot-0`) so the data is easy to identify and clean up. Re-running the script auto-cleans prior seed data before re-seeding.

```bash
cd packages/database

# Dry-run (shows item assignments and expected badges, no DB writes):
pnpm tsx scripts/seedTrades.ts --dry-run

# Seed for real:
pnpm tsx scripts/seedTrades.ts
```

Or against the sim DB:

```bash
DATABASE_URL=$SIM_URL pnpm tsx scripts/seedTrades.ts
```

The script assigns items to 5 scenarios:

| Scenario | Volume shape | Price shape | Expected badge |
|---|---|---|---|
| volume-rising | buys >> sells | flat | RISING |
| volume-dropping | sells >> buys | flat | DROPPING |
| price-rising | balanced | +15% over 7 days | RISING |
| price-dropping | balanced | -15% over 7 days | DROPPING |
| stable | balanced | flat | STABLE |

After seeding, start the API and verify:

```bash
# If you seeded the sim DB:
DATABASE_URL=$SIM_URL pnpm dev:api

# Then test:
curl localhost:3000/stats/items/<item-id>/price-prediction
curl localhost:3000/stats/items/<item-id>/price-history?days=7
curl localhost:3000/stats/items/<item-id>/trade-volume?days=7
```

The item IDs and expected badges are printed by the script when it runs.

## Deploying value sheets to prod

Migrations apply automatically via CI/CD. The scripts below are **one-time backfills** that need to be run manually against the prod DB after deploy. Always validate against the sim DB first (see steps 5–7 above) before pointing at prod.

Run order:

```bash
cd packages/database

# 1. Backfill MM2Values historical prices (2017–2020 snapshots)
DATABASE_URL=<prod-url> pnpm tsx scripts/backfills/mm2values.ts

# 2. Backfill roskins.gg historical prices (pre-launch through 2025-05-21)
DATABASE_URL=<prod-url> pnpm tsx scripts/backfills/roskins.ts

# 3. Seed item groups (88 official sets + ~112 pattern-based groups)
DATABASE_URL=<prod-url> pnpm tsx scripts/backfills/itemGroups.ts
```

All three scripts are **idempotent** — safe to re-run. They skip rows that already exist (price points by `(itemDetailsId, createdAt, source)`, group memberships by `(itemDetailsId, groupId)`).
