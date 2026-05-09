# Database Rules (packages/database)

## Prisma Workflow
1. Edit schema at `packages/database/prisma/schema.prisma`
2. Run `cd packages/database && pnpm migrate` to create migration
3. Run `cd packages/database && pnpm generate` to regenerate client
4. Rebuild dependent packages if needed

## Access Pattern
- Always import from `@bloxswaps/database`, never directly from `@prisma/client`.
- The database package exports the generated Prisma client and types.

## Migrations
- Use `prisma migrate dev` for local development (creates migration + applies it).
- Use `prisma migrate deploy` for production (applies existing migrations only).
- Never edit migration SQL files after they've been committed.

## Local Dev
- PostgreSQL 17 runs via Docker: `pnpm infra:up`
- Connection string is in `.env` (not `.env.local`) for the database package.
- Prisma Studio: `cd packages/database && pnpm studio`
