# @bloxswaps/botops

Internal operations console for the Roblox bot fleet. It reads a live snapshot of every
bot (socket, game session, lobby, emulator, recovery, current trade) and lets an operator
triage and act on it — restart, drain, reboot the emulator, inject a cookie, block a lobby
player, send a canned message.

Read-only against Postgres and Redis. Commands go to the bot gateway over Socket.IO.

`ARCHITECTURE.md` says this console opens no Prisma connection, because `apps/api` owns
Postgres. That is still where this is going — a roster endpoint on `apps/api` — but the
roster exists only in Postgres and `apps/bot` publishes the runtime half alone. So
`src/server/prisma.ts` opens a read-only connection as a deliberate, approved bootstrap. It
is the one place in the app that does, and `src/server/fleet.ts` is the only caller.

Dark-only, English-only, `noindex` on every route. Never link it from a public surface.

## Running it

```bash
pnpm install
pnpm dev:botops      # or: pnpm --filter @bloxswaps/botops dev
```

`next dev` claims port 3000, which `pnpm dev:web` also wants — run one at a time, or pass
`-p 3100` when you need both.

```bash
pnpm --filter @bloxswaps/botops build       # generates the Prisma client, then next build
pnpm --filter @bloxswaps/botops typecheck
pnpm --filter @bloxswaps/botops lint
```

## Environment

All server-side; there are no `NEXT_PUBLIC_` vars. Validated in `env.mts`
(`@t3-oss/env-nextjs` + Zod). Put secrets in `.env.local`.

| Variable | Required | What it is |
|---|---|---|
| `REDIS_URL` | yes | Redis holding the live fleet keys — which sockets are open and each bot's lobby occupancy. |
| `DATABASE_URL` | yes | Postgres holding the roster, the cookie rows and the open trade legs. Read-only. |
| `BOT_SOCKETIO_URL` | to send commands | Base URL of the bot gateway's Socket.IO server. |
| `SITE_AUTH_KEY` | to send commands | Admin key the bot gateway checks before accepting an operator command. |
| `BOTOPS_ALB_ARN` | yes | ARN of the load balancer in front of the console. The signed identity is only trusted when the assertion's `signer` equals it. |
| `PROXY_URL` | to check cookies | Our proxy, so cookie checks never hit `*.roblox.com` from a datacenter IP. |
| `PROXY_KEY` | to check cookies | Key the proxy checks. |
| `AWS_REGION` | no | Where the load balancer publishes its signing keys. Defaults to `us-east-2`. |
| `WEB_PUSH_PUBLIC_KEY` | to send notifications | VAPID public half from `npx web-push generate-vapid-keys`. Served to a browser so it can subscribe. |
| `WEB_PUSH_PRIVATE_KEY` | to send notifications | VAPID private half. Never leaves the task. Without both halves no sweep starts and the bell says push is not set up. |
| `WEB_PUSH_SUBJECT` | no | `mailto:` or `https:` contact a push service complains to. Defaults to `mailto:contact@bloxswaps.com`. |

Roles come from Identity Center groups, not from anything in this repo: `Administrators` grants
admin and `Engineers` grants moderator, mapped in `src/constants/access.ts`. Add or remove people
in AWS and nothing here changes. Somebody in neither group resolves to `role: none` and sees the
no-access page.

Every value is optional in the Zod schema and guarded at its consumer instead, so a missing one
throws a specific error rather than failing the whole boot. The auth gate throws a 500 when
`BOTOPS_ALB_ARN` is unset, so a deployed console can never serve fleet state unauthenticated.

## Running it locally

Nothing sits in front of the origin on localhost, so `src/server/access.ts` resolves a development
operator instead — `local-dev@botops.invalid`, always admin. It requires **both**
`process.env.NODE_ENV === "development"` and `BOTOPS_ALB_ARN` unset. `next build` hard-codes `NODE_ENV` to
`"production"`, so a production bundle cannot take that branch. Every request that does logs a
`botops: NOT AUTHENTICATED` warning to the server console, and the sidebar footer carries a
`LOCAL DEV` marker under your email — if you cannot see that marker, you are not on the local login.

`.env.local` for a local run against production infrastructure:

```bash
REDIS_URL=redis://<prod redis host>:6379
DATABASE_URL=postgresql://<prod postgres host>:5432/<db>
# BOT_SOCKETIO_URL — leave this UNSET. See below.
```

**You must be on the VPN.** Neither prod Redis nor prod Postgres is reachable from a normal
connection; both sit inside the VPC and both will simply time out until the tunnel is up. Leave
`BOTOPS_ALB_ARN` and `SITE_AUTH_KEY` unset.

### Leave `BOT_SOCKETIO_URL` unset

This is the single most dangerous thing about running the console locally. With it set, the command
path is live against the real bot gateway, and the commands are not simulations — `Reboot emulator`
reaches `adb shell am force-stop` on a physical emulator with **no idle check**. Fire it at a bot
that is mid-trade and you strand the leg: the items have already moved on the Roblox side, the
backend never records the completion, and a real user loses real items. There is no undo and no
confirmation beyond the console's own dialog.

Unset, every command fails closed with a clear error and every read-only screen still works, which
is all you need to build against. Only set it when you intend to act on the fleet.

## Where the data comes from

Every route handler reads real infrastructure. There are no fixtures.

`src/server/fleet.ts` assembles each `BotState` from exactly two sources, and they answer different
questions — nothing here has to choose a winner:

| Source | What it answers |
|---|---|
| Postgres `bot` | Which bots exist, and their name, ip, adb port, place id, link code, lobby-owner flag and enabled flag. |
| Postgres `bot_cookie` | How many cookies each bot has on file. Nothing anywhere records whether Roblox still accepts one. |
| Redis `bot:state:<botId>` | The whole runtime half, as `BotStateSnapshot` in `@bloxswaps/common`: socket, game session, lobby, recovery, open leg, rate-limit budgets, list sizes and inventory sync. Written by `apps/bot` on every delta under a 90s TTL. |

Inside the snapshot, `null` means **we did not measure this** — never zero and never false.
`packages/common/src/types/bot-state.ts` names, field by field, what each one means.

The snapshot itself is nullable, and that is a different fact: `bot.snapshot === null` means
`apps/bot` has published nothing for that bot, so its runtime half is unknown rather than empty.
When **every** bot is in that state the console is degraded — `isFleetDegraded` in
`src/lib/bot-status.ts` — and the full-width banner says the bot service is not reporting. A fleet
that is publishing with every socket closed is a different emergency and shows as offline bots.
`commandGate` holds every command aimed at a bot with no snapshot, so a degraded console is inert
without needing a flag of its own.

`HostState`'s measurements all come back `null` — no host agent exists. A host is a distinct `ip` on
the roster; there is no host table. Its label is derived — `HOST-` plus the ip's last octet — in
`hostLabel()` in `src/server/fleet.ts`, the one place that names a host.

`apps/bot` also announces each delta on the `bot:state` pub/sub channel. `src/server/bot-state-stream.ts`
holds one Redis subscriber per server instance and fans it out to `GET /api/bot-state`, an SSE
stream carrying `{ botId }` and nothing else; the browser invalidates that bot's query and re-reads
the hash. This never goes through `apps/api`.

## Not built in this pass

- **The audit log's backing store.** No Prisma table records operator commands and `apps/api`
  exposes no endpoint, so `GET /api/audit` returns `501` and the screen shows its error state.
  Every command is logged to stdout with its actor in the meantime.
- **The remaining new Socket.IO events.** The bot gateway accepts the six emulator events
  (`getEmulatorInventory`, `provisionEmulator`, `getProvisionStatus`, `renameEmulator`,
  `deleteEmulator`, `probeEmulatorAdb`); the rest it does not emit or accept yet.
- **The host-metrics agent.** CPU, RAM, uptime, adb health and the restart queue per emulator host
  have no source; the host screen renders "Not reported" rather than a zero an operator might act on.
- **Mobile layout.** Desktop-first, single breakpoint. The console assumes a wide screen.
- **Drain and stagger progress + abort.** The commands can be issued, but there is no
  progress stream and no way to abort a run mid-flight.
