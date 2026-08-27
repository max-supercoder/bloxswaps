# @bloxswaps/cms-database

The CMS's Prisma schema, its migrations, and the client generated from them.

Separate from `@bloxswaps/database` on purpose: this is a different database with different models,
and nothing in either schema references the other. It lives in `packages/` rather than inside
`apps/cms` so that shared code — the public content shapes in `@bloxswaps/common` — can derive its
types from these models without a package depending on an app.

```bash
cp packages/cms-database/.env.example packages/cms-database/.env   # then set CMS_DATABASE_URL
pnpm --filter @bloxswaps/cms-database generate                     # regenerate the client
pnpm --filter @bloxswaps/cms-database migrate                      # create and apply a migration
pnpm --filter @bloxswaps/cms-database studio
```

`apps/cms` reaches the client through its own `@cms/generated/*` path alias, so app code imports it
exactly as before.
