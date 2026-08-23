# BloxSwaps CMS

The content management system, standalone: its own Next.js app, its own database, its own auth
seam. Nothing here imports `@bloxswaps/database` or `@bloxswaps/dto`, and nothing in the rest of
the monorepo imports this app.

The interface to the public site is eleven `GET /content/*` endpoints — see
[docs/content-api.md](../../docs/content-api.md) for the contract and
[docs/cms-port-decisions.md](../../docs/cms-port-decisions.md) for what the port decided and why.

## Running it

Needs Postgres (`pnpm infra:up` at the repo root) and a database of its own:

```bash
createdb bloxswaps_cms                       # or: docker exec bloxswaps-bloxswaps-db-1 createdb -U postgres bloxswaps_cms
cp apps/cms/.env.example apps/cms/.env       # then set CMS_DATABASE_URL
pnpm --filter @bloxswaps/cms migrate         # creates the schema, including the citext extension
pnpm --filter @bloxswaps/cms dev             # http://localhost:3002
```

To work against real content rather than an empty database, copy it out of the BloxSwaps one:

```bash
SOURCE_DATABASE_URL=… CMS_DATABASE_URL=… apps/cms/scripts/copy-from-core.sh
```

There is no postgres client on Windows hosts, so run that one inside the container:
`docker exec -i bloxswaps-bloxswaps-db-1 bash -s < apps/cms/scripts/copy-from-core.sh`, with both
URLs passed as `-e` flags.

## Verifying it

```bash
pnpm --filter @bloxswaps/cms typecheck
pnpm --filter @bloxswaps/cms build
pnpm biome check apps/cms
```

With the app running, assert that it still serves the frozen read contract — field lists and status
codes across all eleven endpoints:

```bash
node apps/cms/scripts/check-contract.mjs                     # defaults to localhost:3002
node apps/cms/scripts/check-contract.mjs https://cms.example.com /mm2-values
```

The stronger check compares it against the API it replaces. Start the old one from the
`feat/admin-cms` worktree, pointed at the BloxSwaps database, then:

```bash
node apps/cms/scripts/diff-against-api.mjs http://localhost:3000
```

Both read the same source content, so any difference is the port changing behaviour. Three are
expected — see the deviations recorded in `docs/cms-port-decisions.md`.

## Layout

| Path | What lives there |
|---|---|
| `prisma/schema.prisma` | 14 content models, plus a `Setting` table of its own |
| `src/app/content/**` | the public read endpoints — the frozen contract |
| `src/lib/content/` | queries and response mappers, ported from the API's content module |
| `src/lib/auth/session.ts` | the auth seam; the only file that knows BloxSwaps exists |
| `scripts/` | one-off content copy, and the two verification scripts |
