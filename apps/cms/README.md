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

Nobody signs in to the CMS. The load balancer authenticates the person through Cognito federated to
IAM Identity Center and injects a signed assertion; `src/lib/auth/session.ts` checks that signature
and reads the email out of it. This is the same pattern `apps/botops` runs. An account is created on
first sign-in at `EDITOR`, so granting access means adding someone to the Identity Center
assignment, not provisioning them here. Promotion is deliberate and separate:

```bash
pnpm --filter @bloxswaps/cms set-role someone@bloxswaps.com ADMIN
```

Three things have to be true of the deployment, and none of them are enforced by this code:

1. **The origin is reachable only through the load balancer.** The ALB authenticates and injects a
   header — if the task can be reached directly, anyone can set that header themselves and walk
   straight in. It sits in a private subnet whose security group admits only the ALB's.
2. **`AUTH_ALB_ARN` names our load balancer.** Every ALB in a region signs with keys served from the
   same endpoint, so checking the assertion's `signer` against this ARN is the only thing
   distinguishing one minted for the CMS from one minted by any other load balancer in the account.
3. **`GET /content/*` is exempt.** Those eleven endpoints are the public read contract the website
   consumes anonymously, and the listener's authenticate action covers everything by default. Add a
   listener rule matching `/content/*` that forwards to the target group with no authenticate
   action, at a lower priority number than the default. Miss it and the blog breaks, not the CMS.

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

Fargate on the cluster the rest of BloxSwaps already runs on, behind its own Application Load
Balancer. The listener authenticates through Cognito federated to IAM Identity Center, so a request
reaches the task only once AWS has established who is making it — the same arrangement
`apps/botops` runs.

| Piece | Where |
|---|---|
| Image | `apps/cms/Dockerfile` — `output: "standalone"`, prisma client force-traced in |
| Infrastructure | `infrastructure/modules/cms` — ALB, Cognito pool, ECS service, security groups |
| Image build + service update | `.github/workflows/production-cms-deploy.yaml` |
| Schema | `.github/workflows/production-cms-migrations.yaml` |

Standing it up the first time needs four things done by hand, none of which the code can do:

1. **Create the database.** `CREATE DATABASE bloxswaps_cms` on the existing instance — decision #2.
   `prisma migrate deploy` connects to a database, it does not create one.
2. **Apply `infrastructure/environments/global`**, which creates the ECR repository
   `bloxswaps-cms` the deploy workflow pushes to. It lives there rather than in the production
   environment because repositories are shared across environments.
3. **Seed the secret.** `bloxswaps/production/cms-secret` needs `databaseUrl` and
   `revalidateSecret`. Both keys must exist even if `revalidateSecret` is empty — ECS resolves every
   key at task start, so a missing one stops the task booting rather than degrading.
4. **Point DNS** at the load balancer, at the hostname `cms_domain_name` names. It fixes the Cognito
   callback URL, so a mismatch fails the sign-in redirect rather than anything more obvious.

Then **apply twice**, because Identity Center and Cognito each need something the other creates:

1. `terraform apply` with `cms_saml_metadata_url` empty. This creates the pool, the ALB and the
   service. Nobody can sign in yet, which is the safe direction — the pool has no local accounts
   either.
2. Create the Identity Center application (in **eu-west-2**, where the instance lives) using the
   `cms_cognito_acs_url` and `cms_cognito_entity_id` outputs, assign the people who should have
   access, and take its SAML metadata URL.
3. `terraform apply` again with `cms_saml_metadata_url` set. Federation switches on.

Then the migrations workflow and the deploy workflow. The first person through gets an `EDITOR`
account automatically; promote with `set-role`.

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