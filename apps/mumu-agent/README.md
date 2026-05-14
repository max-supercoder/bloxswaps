# @bloxswaps/mumu-agent

Per-VPS HTTP agent that clones MuMu emulators on the local host.

`MuMuManager.exe` has no remote mode — it only manages VMs on the machine it
runs on. This agent runs on **every VPS** and exposes a tiny HTTP API so the
central `apps/bot` can trigger clones remotely. The actual work is done by
[`@bloxswaps/mumu`](../../packages/mumu).

## Why clone

`MuMuManager clone` copies the data disk, so the Roblox install and Delta files
travel with the clone — but MuMu **randomizes** the device identity (brand,
model, network-access-model, IMEI) on clone, which invalidates the Delta key.
`@bloxswaps/mumu` reads those four `phone_*` settings off the source VM and
writes them back onto the clone, so the key keeps working.

## Setup (per VPS)

1. Install MuMu Player (standard path: `C:\Program Files\Netease\MuMuPlayer\nx_main`).
2. Copy `.env.example` to `.env` and set:
   - `AGENT_AUTH_KEY` — shared secret the bot sends as `x-agent-key`
   - `MUMU_TEMPLATE_ADB_PORT` — ADB port of the copyable template VM on this host
   - `PORT` — the port the agent listens on (default `7766`)
3. `pnpm install && pnpm --filter @bloxswaps/mumu-agent build`
4. `pnpm --filter @bloxswaps/mumu-agent start` (run it as a service / on boot).
5. Open `PORT` in the host firewall so the central bot can reach the agent.

## API

Listens on `PORT` (default `7766`). All routes except `/health` require the
`x-agent-key` header.

| Method | Route     | Body                                              | Returns |
|--------|-----------|---------------------------------------------------|---------|
| GET    | `/health` | —                                                 | `{ ok: true }` |
| GET    | `/info`   | —                                                 | MuMu info for every local VM |
| POST   | `/clone`  | `{ sourceAdbPort?: number, name?: string, launch?: bool }` | `CloneEmulatorResult` |

`POST /clone` clones a source VM, re-applies its device identity onto the clone,
optionally renames it to `name`, and (if `launch: true`) launches it and waits
for boot. The source is the VM at `sourceAdbPort`, or — when that's omitted —
this host's configured `MUMU_TEMPLATE_ADB_PORT`. Clones are serialized: a second
concurrent request gets `409`.
