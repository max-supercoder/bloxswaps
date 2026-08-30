# BloxSwaps

Token/asset swap platform. pnpm monorepo with Turborepo.

## Repo Map

```
apps/
  api/          → NestJS REST API (sessions, auth, swap logic)
  bot/          → NestJS bot service (@bloxswaps/roblox, WebSocket, ADB)
  proxy/        → Express reverse proxy (plain TS, no framework)
  web/          → Next.js 16 frontend (App Router, Turbopack)
  screen-trader/→ Python trade executor that reads the emulator screen (not a pnpm workspace member)
packages/
  database/     → Prisma schema + client (@bloxswaps/database)
  dto/          → Shared DTOs with class-validator (@bloxswaps/dto)
  pubsub/       → Redis pub/sub wrapper with Zod (@bloxswaps/pubsub)
  tsconfig/     → Shared tsconfig base
infrastructure/ → IaC (currently empty)
grafana/        → Monitoring dashboards
```

## Stack

- **Runtime:** Node ≥22.18, pnpm 10.32; Python ≥3.10 for `apps/screen-trader`
- **API + Bot:** NestJS 11, Prisma 6.5, PostgreSQL 17, Redis 8
- **Web:** Next.js 16 (App Router), React 19, HeroUI v3, Tailwind 4.2, Zustand, TanStack Query, next-intl 4.8, Contentful CMS (GraphQL)
- **Proxy:** Express 4, plain TypeScript
- **Linter:** Biome 2.4 (not ESLint) — `biome check .` / `biome check --write .`
- **Hooks:** Lefthook — pre-commit runs `biome check --write --staged`, commit-msg runs `commitlint`
- **Commits:** Conventional commits enforced via `@commitlint/config-conventional`

## Commands

```bash
# Monorepo
pnpm install                  # Install all workspaces
pnpm lint                     # biome check .
pnpm lint:fix                 # biome check --write .
pnpm infra:up                 # Docker: Postgres 17 + Redis 8
pnpm infra:down               # Stop infra containers

# Apps (dev / build / start)
pnpm dev:web                  # Next.js dev w/ Turbopack
pnpm dev:api                  # NestJS watch mode
pnpm dev:bot                  # NestJS watch mode
pnpm dev:proxy                # tsc --watch

pnpm build:web                # Generates Prisma client, then next build
pnpm build:api                # nest build
pnpm build:bot                # nest build

# Packages
cd packages/database
pnpm generate                 # prisma generate
pnpm migrate                  # prisma migrate dev
pnpm studio                   # prisma studio

# Web-specific
cd apps/web
pnpm typecheck                # tsc --noEmit
pnpm gql:codegen              # GraphQL codegen for Contentful
pnpm sync:messages            # Merge i18n message files

# Bot-specific
cd apps/bot
pnpm test                     # vitest run
pnpm test:watch               # vitest

# Screen-trader (Python) — run from its own directory, it has no pnpm scripts
cd apps/screen-trader
pip install -e .              # editable install; package is `screen_trader`
pytest tests/unit -q          # unit suite
pytest -m live                # needs a real MuMu + Roblox
```

## Cross-Package Imports

| Import path             | Resolves to              |
|-------------------------|--------------------------|
| `@bloxswaps/database`   | `packages/database`      |
| `@bloxswaps/dto`        | `packages/dto`           |
| `@bloxswaps/pubsub`     | `packages/pubsub`        |

All use `workspace:^` protocol. Web depends on `dto`. API depends on `database`, `dto`, `pubsub`. Bot depends on `database`, `pubsub`.

## Key Patterns

- **Error handling (bot):** Throw on failure, never return boolean/null. Guard clauses at the top. See `apps/bot/CLAUDE.md` for full patterns.
- **NestJS modules:** Both `api` and `bot` use standard NestJS module/controller/service pattern with `app.module.ts` as root.
- **Prisma:** Single schema in `packages/database/prisma/schema.prisma`. Generate before building web (`build:web` script handles this).
- **i18n:** Web uses `next-intl` with messages in `apps/web/src/i18n/`. Run `pnpm sync:messages` after editing translations.
- **State (web):** Zustand for client state, TanStack Query for server state. No Redux.
- **CMS:** Contentful via `graphql-request`. Types auto-generated — run `pnpm gql:codegen` after schema changes.
- **Env validation (web):** Uses `@t3-oss/env-nextjs` + Zod for type-safe env vars.
- **UI (web):** HeroUI v3 compound components — no `HeroUIProvider`. CSS-first theming via `@heroui/styles`. Use the HeroUI MCP server (`heroui-react`) for component docs.
- **Animations (web):** `motion` (formerly framer-motion) for entrance animations, layout transitions, drag interactions, and spring physics. Import from `"motion/react"`. CSS keyframes and Tailwind utilities for simple animations.

## MCP Servers

Shared (`.mcp.json` — works on all platforms):
- **Contentful** — CMS content management (OAuth, authenticates in browser)
- **HeroUI Migration** — v2 → v3 migration docs

Local (registered per-machine via setup script):
- **HeroUI React** — v3 component docs, source code, theme variables
- **Next.js DevTools** — Error detection, routes, live state (requires `pnpm dev:web` running)

First-time setup: `node scripts/setup-mcp.mjs` — detects OS and registers local servers correctly.

## Guardrails

- Install packages in the correct workspace: `pnpm --filter @bloxswaps/web add ...`
- Lint with Biome, not ESLint — there is no `.eslintrc`
- Never `@ts-ignore` — fix the type
- Never commit `.env.local`, `node_modules/`, `.next/`, `dist/`
- Run `pnpm lint` before committing (Lefthook does this on staged files automatically)

## See Also

- `apps/bot/CLAUDE.md` — Bot-specific coding patterns
- `.claude/rules/` — Domain-specific rules (loaded automatically)
