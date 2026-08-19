# Windows vision agent

C# host that speaks the existing Nest `/bot` WebSocket protocol for **one** sandboxed Roblox Player HWND. Capture + icon/OCR + clicks replace Lua remotes. This is not a pnpm package.

**Spec:** [SPEC.md](./SPEC.md) — plain-language system explanation plus the Windows host contract (roles, login ticket, capture, clicks, `/bot` JSON). Nest trade brain: `apps/bot/TRADE_FLOW.md`.

Official Roblox MCP is Studio-only. Do not attach executor MCPs.

## Layout

```
apps/bot-agent/
  BloxSwaps.BotAgent.sln
  fixtures/                 offline MM2 PNG pack (placeholders OK)
  debug/frames/             live-overlay.png (2s HUD) + disagree dumps (gitignored PNGs)
  src/BloxSwaps.BotAgent.Contracts/   JSON bootstrap + /bot shapes
  src/BloxSwaps.BotAgent.Core/        protocol, sandbox paths, vision, click map
  src/BloxSwaps.BotAgent/             WGC (halt if capture fails), auth ticket launch, ClientWebSocket
  tests/BloxSwaps.BotAgent.Tests/
```

## Lab with Nest (cookie stays in the database)

1. Mark one bot `runtime = WINDOWS` and `adb_port = NULL`. Keep `.ROBLOSECURITY` in the `bot_cookie` row — never in git or agent env.
2. Copy `apps/bot/.env.example` → `apps/bot/.env`. Set `BOT_AUTH_TOKEN`. Nest HTTP + `/bot` WS share `PORT` (default **3000**).
3. Run Nest: `pnpm dev:bot`
4. Run the agent with **only** `BOT_ID` (same as the bot row id / Roblox user id) and `BOT_AUTH_TOKEN` (same secret as Nest):

```bash
cd apps/bot-agent
dotnet test BloxSwaps.BotAgent.sln
$env:BOT_ID='123456789'
$env:BOT_AUTH_TOKEN='your_bot_auth_token_here'
dotnet run --project src/BloxSwaps.BotAgent/BloxSwaps.BotAgent.csproj
```

The agent `GET`s `http://127.0.0.1:3000/internal/bots/{BOT_ID}/bootstrap` with `Authorization: Bearer $BOT_AUTH_TOKEN`, then connects to `wsUrl` from that JSON.

Windows x64, .NET 9 SDK, Roblox Player installed. **One unattended bot per PC** — a human using that machine during a trade is unsupported (real OS cursor / focus). Close the human Roblox Player first — the client singleton mutex can block a second instance (use Sandboxie-Plus later for side-by-side). Do not treat a live login as a unit-test pass.

Launch uses a one-time **auth ticket** (`POST auth.roblox.com/v1/authentication-ticket`) and the `roblox-player:` protocol. The agent does **not** plant `.ROBLOSECURITY` into a Chromium sqlite DB (Windows Player is native C++, not a WebView). Fetch happens immediately before launch; tickets expire in ~30s. Never log the cookie or ticket.

If Roblox is blocked on the ISP and **Windscribe split tunnel** is Inclusive (only listed apps use the VPN), put the Player **and** the agent on that list so the ticket is minted from the same exit IP as the cookie:

- `RobloxPlayerBeta.exe`
- `RobloxPlayerLauncher.exe`
- `BloxSwaps.BotAgent.exe` (the published/bin exe `dotnet run` starts)
- `dotnet.exe` (if you launch via `dotnet run`)

Otherwise the agent hits the blocked ISP path (TLS reset) and falls back to Nest's proxy, which is a **different IP** than Windscribe and can fail join. Optional: `BOT_ROBLOX_PROXY=http://127.0.0.1:<windscribe-proxy-port>` if you enable Windscribe's local proxy gateway.

## Env vars

| Variable | Required | Purpose |
|---|---|---|
| `BOT_ID` | yes | Roblox user id string (Lua `on_connect.id`, Nest bot row id) |
| `BOT_AUTH_TOKEN` | yes | Same secret as Nest `BOT_AUTH_TOKEN` (Bearer + `/bot` handshake) |
| `BOT_WS_URL` | default `ws://127.0.0.1:3000/bot` | Fallback Nest `/bot` socket when bootstrap is unreachable. Prefer `wsUrl` from bootstrap. |
| `BOT_BOOTSTRAP_URL` | default `http://127.0.0.1:3000/internal/bots/{BOT_ID}/bootstrap` | Override the Nest bootstrap URL. Cookie + placeId + linkCode + wsUrl + authToken. |
| `ROBLOX_COOKIE` | launch, if no Nest | `.ROBLOSECURITY` fallback. Never commit this. |
| `PLACE_ID` | launch, if no Nest | MM2 place id fallback |
| `LINK_CODE` | launch, if no Nest | VIP link code fallback |
| `JOB_ID` | no | Optional; vision cannot read Lua `game.JobId` |
| `BOT_SKIP_LAUNCH` | no | `true` = socket only, no Player (protocol lab) |
| `BOT_ROBLOX_PROXY` | no | HTTP proxy for ticket mint (Windscribe proxy gateway). Also reads `HTTPS_PROXY`. |
| `BOT_SANDBOX_ROOT` | no | Reserved for optional AppData isolation |
| `BOT_DEBUG_FRAMES_DIR` | no | Overlay + disagree PNG dir (default `apps/bot-agent/debug/frames`) |
| `BOT_UI_LAYOUT` | no | Override `fixtures/ui-layout.json` |
| `BOT_CATALOG_PATH` | no | JSON array of `{ inGameName, displayName, type, image }` |

`--skip-launch` is the same as `BOT_SKIP_LAUNCH=true`.

### Bootstrap contract

`GET http://127.0.0.1:3000/internal/bots/{BOT_ID}/bootstrap` with `Authorization: Bearer $BOT_AUTH_TOKEN`. Body is `BootstrapPayload` in `src/BloxSwaps.BotAgent.Contracts/BootstrapPayload.cs`:

```json
{
  "botId": "123",
  "cookie": "<.ROBLOSECURITY from DB>",
  "placeId": "142823291",
  "linkCode": "...",
  "wsUrl": "ws://localhost:3000/bot",
  "authToken": "..."
}
```

`catalog` is optional. If bootstrap is unreachable or not 2xx, the agent keeps `ROBLOX_COOKIE` / `PLACE_ID` / `LINK_CODE` / `BOT_WS_URL` stubs and logs that. Do not put cookies in git.

## Stubbed vs real

**Real**

- Auth ticket from cookie via `auth.roblox.com`, then `roblox-player:` deep link (placeId + linkCode). No Chromium sqlite, no HKCU `.ROBLOSECURITY` write
- **One** HWND wait (`RobloxPlayerBeta` after protocol handoff)
- Isolation: Sandboxie-Plus for AppData/registry/mutex if a human Player must stay open. `LOCALAPPDATA` override does **not** bypass the singleton mutex and is not used on this launch path
- `ClientWebSocket` to `/bot`: `on_connect`, `bot_state_update` → in-memory `currentBotTradeId`, `bot_action_response` with the **same** `messageId`
- HWND capture via Windows.Graphics.Capture only (halt with `Capture Failed` if WGC fails; no PrintWindow)
- On HWND attach, resize the Player client to **1280×720** before vision; halt if resize fails
- Scene classifier from layout-region OCR (crop → grayscale → binary threshold → Windows OCR), slot dHash vs catalog `ItemDetails.image`, fuzzy OCR name check
- Accept ready vs cooldown from **green vs gray** at `acceptRegion` (not Please wait / Accept OCR)
- Counterparty identity from trade-window `usernameRegion` on `trade_started` (no lobby `player_joined` OCR)
- Disagree → dump `debug/frames/*_annotated.png`, **no** named `trade_updated`
- Lab HUD → overwrite `debug/frames/live-overlay.png` every ~2s (timestamped copy on click)
- Clicks for add / accept / decline / cancel / open inventory
- Inventory snapshot after the window closes (replaces Lua settlement journal)
- DeviceSelect click only if that scene is classified
- `send_user_message` fail-soft; `get_all_players` returns observed players only
- Nest `GET /internal/bots/:botId/bootstrap` (WINDOWS-only, cookie from DB)

**Stubbed / lab-later**

- Real MM2 PNG fixtures (folders have `expected.json` + 1×1 `placeholder.png`)
- Chat UI, send_trade_request
- Live BotTrade — do not treat a real login as a unit-test pass

## Fixture tests

```bash
cd apps/bot-agent
dotnet test tests/BloxSwaps.BotAgent.Tests/BloxSwaps.BotAgent.Tests.csproj --filter FullyQualifiedName~FixtureSchemaTests
```

All tests: `dotnet test BloxSwaps.BotAgent.sln`
