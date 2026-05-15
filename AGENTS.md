# BloxSwaps — Agent Instructions

> Shared source of truth for all AI coding agents (Claude Code, Codex, Copilot).
> Claude-specific extensions are in `CLAUDE.md` and `.claude/rules/`.

## Project

BloxSwaps — token/asset swap platform. pnpm + Turborepo monorepo.

## Repo Map

```
apps/
  api/          → NestJS 11 REST API (auth, sessions, swap logic)
                  Depends on: database, dto, pubsub
  bot/          → NestJS 11 bot service (@bloxswaps/roblox, WebSocket, ADB automation)
                  Depends on: database, pubsub
  proxy/        → Express reverse proxy (plain TypeScript, no framework)
  web/          → Next.js 16 frontend (App Router, Turbopack, React 19)
                  Depends on: dto
packages/
  database/     → Prisma 6.5 schema + generated client (PostgreSQL 17)
  dto/          → Shared DTOs (class-validator + class-transformer)
  pubsub/       → Redis pub/sub wrapper (Zod-validated messages)
  tsconfig/     → Shared TypeScript base config
```

## Stack

| Layer      | Tech                                                        |
|------------|-------------------------------------------------------------|
| Runtime    | Node ≥22.18, pnpm 10.32, Turborepo                         |
| API + Bot  | NestJS 11, Prisma 6.5, PostgreSQL 17, Redis 8               |
| Web        | Next.js 16 (App Router), React 19, Tailwind 4.2, HeroUI v3 |
| Web state  | Zustand (client), TanStack Query (server)                   |
| Web i18n   | next-intl 4.8                                               |
| Web CMS    | Contentful (graphql-request, codegen)                       |
| Proxy      | Express 4, TypeScript                                       |
| Linter     | Biome 2.4 (NOT ESLint)                                     |
| Hooks      | Lefthook (biome on pre-commit, commitlint on commit-msg)    |
| Commits    | Conventional commits (@commitlint/config-conventional)      |
| Infra      | Docker Compose (Postgres + Redis for local dev)             |

## Commands

| Task                    | Command                                            |
|-------------------------|----------------------------------------------------|
| Install                 | `pnpm install`                                     |
| Lint                    | `pnpm lint` (biome check .)                        |
| Lint + fix              | `pnpm lint:fix` (biome check --write .)            |
| Dev — web               | `pnpm dev:web`                                     |
| Dev — api               | `pnpm dev:api`                                     |
| Dev — bot               | `pnpm dev:bot`                                     |
| Build — web             | `pnpm build:web` (generates Prisma, then next build)|
| Build — api             | `pnpm build:api`                                   |
| Test — bot              | `cd apps/bot && pnpm test`                         |
| Typecheck — web         | `cd apps/web && pnpm typecheck`                    |
| Prisma generate         | `cd packages/database && pnpm generate`            |
| Prisma migrate          | `cd packages/database && pnpm migrate`             |
| Prisma studio           | `cd packages/database && pnpm studio`              |
| GraphQL codegen         | `cd apps/web && pnpm gql:codegen`                  |
| Local infra up          | `pnpm infra:up` (Postgres + Redis via Docker)      |
| Local infra down        | `pnpm infra:down`                                  |

## Conventions

### TypeScript
- Strict mode. No `any` — use `unknown` and narrow.
- Shared types via DTOs in `@bloxswaps/dto`. App-local types in each app's own `types/` or `@types/`.

### NestJS (api + bot)
- Standard module/controller/service pattern. Root module is `app.module.ts`.
- Throw on failure, never return boolean/null to signal errors.
- Guard clauses first, happy path last.
- See `apps/bot/CLAUDE.md` for bot-specific patterns.

### Next.js (web)
- App Router with `src/app/` directory.
- Zustand for client state, TanStack Query for server state.
- HeroUI v3 compound components. No HeroUIProvider, no framer-motion. CSS-first theming via `@heroui/styles`.
- Tailwind 4.2 for custom styling. Config via CSS, not tailwind.config.js.
- next-intl 4.8 for i18n (messages in `src/i18n/`).
- Contentful CMS with auto-generated GraphQL types.
- Env validation via `@t3-oss/env-nextjs` + Zod.
- Animations via CSS keyframes and Tailwind utilities only — no JS animation libraries.

### Prisma
- Single schema at `packages/database/prisma/schema.prisma`.
- Always run `pnpm generate` in `packages/database` after schema changes.
- `build:web` handles this automatically.

### Naming
- Files/dirs: `kebab-case`
- Components/types/classes: `PascalCase`
- Functions/variables: `camelCase`

### Git
- Conventional commits: `feat:`, `fix:`, `chore:`, `refactor:`, `test:`, `docs:`
- Lefthook auto-runs Biome on staged files + commitlint on commit messages.

## Guardrails

- Install packages in the correct workspace (`pnpm --filter @bloxswaps/web add ...`)
- Lint with **Biome** — there is no ESLint config
- Never commit `.env.local`, `node_modules/`, `.next/`, `dist/`
- Never use `@ts-ignore`
