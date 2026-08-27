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

Nobody signs in to the CMS. Cloudflare Access verifies the person at the edge and injects a signed
JWT; `src/lib/auth/session.ts` checks that signature and reads the email out of it. An account is
created on first sign-in at `EDITOR`, so granting access means adding someone to the Access policy,
not provisioning them here. Promotion is deliberate and separate:

```bash
pnpm --filter @bloxswaps/cms set-role someone@bloxswaps.com ADMIN
```

Three things have to be true of the deployment, and none of them are enforced by this code:

1. **The origin has no reachable address.** Access verifies at the edge and injects a header — if
   the origin can be reached directly, anyone can set that header themselves and walk straight in.
   The task runs behind a Cloudflare Tunnel in a private subnet with an egress-only security group,
   so there is nothing to reach.
2. **`AUTH_AUDIENCE` is the application AUD tag.** Access signs every application in a team with
   the same key, so the audience claim is the only thing distinguishing a token minted for the CMS
   from one minted for anything else in the team.
3. **`GET /content/*` is exempt.** Those eleven endpoints are the public read contract the website
   consumes anonymously, and Access protects a hostname. Define **two** applications on the same
   host — `cms.<domain>/content` with a Bypass/Everyone policy, and `cms.<domain>` with the real
   allow policy. Access matches the more specific path first.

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

## Deploying

Fargate on the cluster the rest of BloxSwaps already runs on, reached through a Cloudflare Tunnel
rather than a load balancer. The task definition carries two containers: the CMS, and a
`cloudflared` sidecar that dials out to Cloudflare and serves traffic back down that connection.
They share the task network namespace, so the tunnel reaches the app on loopback and the app
publishes no port to the VPC at all.

| Piece | Where |
|---|---|
| Image | `apps/cms/Dockerfile` — `output: "standalone"`, prisma client force-traced in |
| Infrastructure | `infrastructure/modules/cms` — ECS service, tunnel sidecar, egress-only SG |
| Image build + service update | `.github/workflows/production-cms-deploy.yaml` |
| Schema | `.github/workflows/production-cms-migrations.yaml` |

Standing it up the first time needs five things done by hand, none of which the code can do:

1. **Create the database.** `CREATE DATABASE bloxswaps_cms` on the existing instance — decision #2.
   `prisma migrate deploy` connects to a database, it does not create one.
2. **Create the ECR repository** `bloxswaps-cms`, which the deploy workflow pushes to.
3. **Create the tunnel** in Cloudflare Zero Trust, route the hostname to `http://localhost:3002`,
   and take its token. A token-run tunnel takes its ingress rules from the dashboard rather than
   from a config file in the image, so the hostname mapping lives there.
4. **Create the two Access applications** described above, and copy the AUD tag of the CMS one into
   `cms_auth_audience`. Without it the app refuses to start in production, deliberately.
5. **Seed the secret.** `bloxswaps/production/cms-secret` needs `databaseUrl`,
   `cloudflareTunnelToken` and `revalidateSecret`. All three keys must exist even if
   `revalidateSecret` is empty — ECS resolves every key at task start, so a missing one stops the
   task booting rather than degrading.

Then `terraform apply`, the migrations workflow, and the deploy workflow. The first person through
Access gets an `EDITOR` account automatically; promote with `set-role`.

## Layout

Two of its parts live outside the app, so that shared code can reach them without a package
depending on an app: the schema and its client are `packages/cms-database`, and the public
response shapes and their mappers are `packages/common/src/content`. App code still imports the
client as `@cms/generated/client` — that is a path alias, not a directory.

| Path | What lives there |
|---|---|
| `src/app/content/**` | the public read endpoints — the frozen contract |
| `src/app/(admin)/**` | the editor screens. Blog is ported; the other five sections are stubs |
| `src/app/healthz` | what the load balancer polls — touches nothing |
| `src/lib/content/` | the queries behind them, ported from the API's content module |
| `src/lib/admin/` | the write side: posts, translations, status transitions, media |
| `src/lib/auth/session.ts` | the auth seam; the only file that reads a proxy assertion |
| `scripts/` | one-off content copy, `set-role`, and the two verification scripts |