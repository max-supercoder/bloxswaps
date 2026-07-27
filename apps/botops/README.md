# @bloxswaps/botops

Internal operations console for the Roblox bot fleet. It reads a live snapshot of every
bot (socket, game session, lobby, cookie, emulator, recovery, current trade) and lets an
operator triage and act on it — restart, drain, reboot the emulator, refresh cookies,
block a lobby player, send a canned message.

Read-only against Postgres and Redis. Commands go to the bot gateway over Socket.IO.

`ARCHITECTURE.md` says this console opens no Prisma connection, because `apps/api` owns
Postgres. That is still where this is going — a roster endpoint on `apps/api` — but nothing
writes the Redis read model yet, and the cold half of the fleet exists only in Postgres. So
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
| `CF_ACCESS_TEAM_DOMAIN` | yes | Cloudflare Access team domain, e.g. `bloxswaps.cloudflareaccess.com`. |
| `CF_ACCESS_AUD` | yes | Cloudflare Access application audience tag. |
| `BOTOPS_ADMIN_EMAILS` | yes | Comma-separated emails granted the admin role. |
| `BOTOPS_MODERATOR_EMAILS` | no | Comma-separated emails granted the moderator role. |

An Access identity in neither allowlist resolves to `role: none` and sees the no-access page, so
`BOTOPS_ADMIN_EMAILS` has to be set before anyone can use the deployed console.

Every value is optional in the Zod schema and guarded at its consumer instead, so a missing one
throws a specific error rather than failing the whole boot. The auth gate throws a 500 when
`CF_ACCESS_*` are unset, so a deployed console can never serve fleet state unauthenticated.

## Running it locally

Nothing sits in front of the origin on localhost, so `src/server/access.ts` resolves a development
operator instead — `local-dev@botops.invalid`, admin unless you put that address in
`BOTOPS_MODERATOR_EMAILS`. It requires **both** `process.env.NODE_ENV === "development"` and
`CF_ACCESS_TEAM_DOMAIN` + `CF_ACCESS_AUD` unset. `next build` hard-codes `NODE_ENV` to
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
`CF_ACCESS_TEAM_DOMAIN`, `CF_ACCESS_AUD` and `SITE_AUTH_KEY` unset.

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

`src/server/fleet.ts` assembles each `BotState` from the two sources that exist today:

| Source | What it answers |
|---|---|
| Postgres `bot` | Which bots exist, and their name, ip, adb port, place id, link code, lobby-owner flag and enabled flag. |
| Postgres `bot_cookie` | How many cookies each bot holds in rotation. |
| Postgres `bot_trade` | The bot's open leg, and the counterparty's Roblox username off the parent trade. |
| Redis `bots:live` | Whether the bot's socket is open. Rewritten whole every 10s under a 90s TTL. |
| Redis `bot:<botId>:lobby` | Lobby occupancy, and — from the key's remaining TTL — when it was last reconciled. The count **includes the bot itself**, so an absent key means the lobby is gone, not that it is empty. |

Everything else on `BotState` and all of `HostState`'s measurements come back `null`, because
nothing on the platform writes them. `null` means **we did not measure this** — never zero and
never false. `src/types/bot-state.ts` names, field by field, why each one has no producer.

A host is a distinct `ip` on the roster; there is no host table. Its label is derived — `HOST-` plus
the ip's last octet — in `hostLabel()` in `src/server/fleet.ts`, the one place that names a host.

If `bot:state:<botId>` is ever populated, that snapshot wins over the derived record for that bot.
Nothing writes it today.

## Not built in this pass

- **The Redis read model in `apps/bot`.** Nothing writes the `bot:state` / `host:state`
  snapshots or the `events:stream` this app reads. The fleet, hosts and bot screens run on the
  derived record above; the event feed and timeline stay empty until it lands.
- **The audit log's backing store.** No Prisma table records operator commands and `apps/api`
  exposes no endpoint, so `GET /api/audit` returns `501` and the screen shows its error state.
  Every command is logged to stdout with its actor in the meantime.
- **The eight new Socket.IO events.** The bot gateway does not emit or accept them yet.
- **The host-metrics agent.** CPU, RAM, uptime, adb health and the restart queue per emulator host
  have no source; the host screen renders "Not reported" rather than a zero an operator might act on.
- **Mobile layout.** Desktop-first, single breakpoint. The console assumes a wide screen.
- **Drain and stagger progress + abort.** The commands can be issued, but there is no
  progress stream and no way to abort a run mid-flight.
