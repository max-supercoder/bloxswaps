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
cp packages/cms-database/.env.example packages/cms-database/.env   # the same URL, for the prisma CLI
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

## Access

Nobody signs in to the CMS. Cloudflare Access sits in front of it, verifies the person, and injects
a signed JWT; `src/lib/auth/session.ts` checks that signature and reads the email out of it. An
account is created on first sign-in at `EDITOR`, so granting access means adding someone to the
Access policy, not provisioning them here. Promotion is deliberate and separate:

```bash
pnpm --filter @bloxswaps/cms set-role someone@bloxswaps.com ADMIN
```

Three things have to be true of the deployment, and none of them are enforced by this code:

1. **The origin has no public address.** Access verifies at the edge and injects a header — if the
   origin is reachable directly, anyone can set that header themselves and walk straight in. A
   Cloudflare Tunnel is what closes this; an ALB-only security group is the AWS equivalent.
2. **`AUTH_AUDIENCE` is set to the application's AUD tag.** Access signs every application in a team
   with the same key, so the audience claim is the only thing distinguishing a token minted for the
   CMS from one minted for anything else behind the same team.
3. **`GET /content/*` is exempt.** Access protects a hostname, not a path prefix. Those eleven
   endpoints are the public read contract the website consumes anonymously — they need a bypass
   policy on `/content/*`, or the CMS needs a second hostname that Access does not cover.

Not Cloudflare? The header name is configurable, but an ALB is **not** a drop-in: it signs
`x-amzn-oidc-data` against a per-`kid` PEM endpoint rather than a JWKS document, so `jose`'s
`createRemoteJWKSet` cannot read its keys. That path needs a different key fetch, not a different
URL.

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

Both read the same source content, so any difference is the port-changing behaviour. Three are
expected — see the deviations recorded in `docs/cms-port-decisions.md`.

## Layout

Two of its parts live outside the app, so that shared code can reach them without a package
depending on an app: the schema and its client are `packages/cms-database`, and the public
response shapes and their mappers are `packages/common/src/content`. App code still imports the
client as `@cms/generated/client` — that is a path alias, not a directory.

| Path | What lives there |
|---|---|
| `src/app/content/**` | the public read endpoints — the frozen contract |
| `src/lib/content/` | the queries behind them, ported from the API's content module |
| `src/lib/auth/session.ts` | the auth seam; the only file that reads the Access token |
| `scripts/` | one-off content copy, and the two verification scripts |
