# Windows vision agent spec

This is the contract for the Windows Roblox host. It is written so someone who has never opened this repo and does not write C# can still understand what the system is, then so an implementer can follow the MUST / MUST NOT rules.

How to run it: [README.md](./README.md). Nest trade brain and settlement: `apps/bot/TRADE_FLOW.md`.

---

## Plain language: what this is

BloxSwaps is a website where people swap in-game items. A **bot account** sits in **Murder Mystery 2** (MM2) on Roblox. When a user starts a swap on the site, the server tells that bot: “this person is trading, put these items in, then accept.”

Until this path existed, bots ran on **Android emulators** with a **Lua script inside the game**. That script could talk to Roblox internals (remotes). On **Windows Roblox Player** that is not allowed: the official client is protected, and we do not inject into it. Official Roblox MCP is Studio-only. Do not attach executor MCPs. Do not inject into `RobloxPlayerBeta.exe`.

The Windows path is a **separate program** (`apps/bot-agent`) that:

1. Logs the bot into Roblox Player (without stuffing a cookie into the game like Android does)
2. **Looks at the game window** (screenshots + reading on-screen text)
3. **Moves the real mouse** and clicks
4. Speaks the **same JSON messages** the old Lua bots already spoke to the server (`/bot` WebSocket)

The website server (Nest, `apps/bot`) is still the **brain**. This program is Perception + Decision + Action + Verification against one HWND — not a place that invents offers.

C# here just means “a Windows desktop program.” It is not a Node app. Nest is still Node.

**One sentence:** Nest decides the swap; the Windows program watches one Roblox window and clicks like a person — using text to know the screen, and pictures / colors / percentages to know where the buttons are — and it cannot start the trade, only accept the one the other player sends.

**Target architecture (locked):** every tick is **Perception → Decision → Action → Verification**. Vision MUST NOT click. Design detail: [docs/superpowers/specs/2026-08-21-perception-decision-action-verification-design.md](../../docs/superpowers/specs/2026-08-21-perception-decision-action-verification-design.md). Today’s code still mixes some of these in `VisionLoop`; implementers MUST migrate toward the split below, not deepen the mix.

---

## Jobs and the tick arc

| Job | Who | What it decides |
|---|---|---|
| **Brain** | Nest `/bot` + Postgres | Which site trade is live, which items to add, when to accept / decline / cancel, how to settle |
| **Perception** | Agent (WGC + OCR/CV/hash) | What is on screen: scene + widgets (bounding boxes). No click points. No SendInput. |
| **Decision** | Agent Action Planner | Whether / what to do from UI state + Nest intent. Emits verbs (`Click` center of widget, `TypeText`, `Wait`, …). Nest outbound JSON lives here. |
| **Action** | Agent `IInputController` | Execute verbs as OS input (`SendInput` today). Swappable backend. |
| **Verification** | Next tick’s Perception vs last `ExpectedUi` | Did the GUI change? Not `SendInput` return value. |
| **Login** | Agent ticket + launcher | Authenticated Player process for this bot |

The agent MUST NOT compute offers, values, or “who should I trade.” Those live in `Trade` / `BotTrade` / `TradeItem`. Changing the DB offer does **not** require a Player relaunch; Nest reads it on `trade_started`. Nest `/bot` protocol MUST NOT change for this split.

```
Postgres (cookie, VIP, Trade)
        │
        ▼
Nest  — HTTP bootstrap + WebSocket /bot
        │
        ▼
Agent ── login ticket ──► Roblox Player (one window)
     WGC → Perception → UiState → Decision → Action → IInputController
                              ▲________________| (next tick = Verification)
```

Code names (target): Perception (today partly `VisionLoop`), Decision (`ActionPlanner`), Action (`IInputController` / `SendInputClicker`), login = `AuthTicketClient` + `RobloxLauncher`. HWND = the one game window this process owns.

### Scenes in scope

**Loading**, **Lobby**, **Trading** (phases: Request sidebar | Window), **Disconnect**.

Inventory as a product scene is out for now (trade-window left-panel search/slots for `add_items_to_trade` stay). Nest `bot_action` names and response shapes stay unchanged.

### Layer rules (MUST)

- Perception emits widgets `{ id, box, source, color? }` — pill vs fat card stays here. No `Click`, no debounce, no Nest intent.
- Decision clicks **center** of a widget box (or emits `Wait` / `TypeText`). Debounce / retry / lobby-once / Nest gate live here.
- Action maps center → client → screen → virtual-desktop. Foreground + precheck + `SendInput` live here. Diagnose click miss here — not by rewriting vision. Anti-aliasing is OCR-only.
- Verification = next `UiState` vs `ExpectedUi` (scene change, widget gone, color flip). Input ack is not success.

---

## Locked product decisions

- **One process, one window, unattended.** One bot per PC. A human using the same PC during a trade will steal or lose focus and is **unsupported**. Many windows on one PC is later work. Roblox’s singleton mutex MAY block a second Player — close the human Player, or isolate later with Sandboxie-Plus. Overriding `LOCALAPPDATA` MUST NOT be treated as a mutex bypass and is not used on the auth-ticket launch path.
- **Clicks use the real OS cursor** (`SetForegroundWindow` + `SendInput` MOVE|ABSOLUTE|VIRTUALDESK, then LEFTDOWN/UP). On a local lab the human and the bot share that mouse. The Player window MUST be able to receive foreground input during a trade.
- **Capture MUST be that window only**, not a full-desktop screenshot. **Windows.Graphics.Capture is required.** If WGC fails, HALT the agent and log `Capture Failed` (include the WGC exception). Do **not** fall back to `PrintWindow`. A black PrintWindow frame is not a valid scene.
- **Layout is 0–1 of a fixed 1280×720 (16:9) client.** On HWND attach, `MoveWindow` (or equivalent) MUST resize the Player client to **1280×720** before the vision loop. Recalibrate `fixtures/ui-layout.json` against that size. Other aspect ratios are unsupported. If resize fails, log and halt — do not run vision on a random client rect.
- **Cookie and auth ticket MUST NOT** be logged, committed, or written to `launchSettings.json`.
- **Windows cannot send the inbound trade request** (`send_trade_request` is unmapped / soft-fail). A human (or the other player) still has to SEND it. Vision only auto-accepts the sidebar. Lua’s lobby ping does not exist here.
- **Icon hash vs catalog `ItemDetails.image` AND OCR name** must both agree (fuzzy ~80%, never exact `ocr == name`) before a named `trade_updated`. Disagree → dump PNG under `debug/frames/`, no named update.
- **`Bot.runtime` is ANDROID | WINDOWS.** WINDOWS skips ADB / Lua / emulator restart. Bootstrap is `GET /internal/bots/:botId/bootstrap` with Bearer `BOT_AUTH_TOKEN`.
- **Login is an auth ticket** + `roblox-player:` URI. Do **not** plant Chromium sqlite or HKCU `.ROBLOSECURITY`.
- **OCR is Windows.Media.Ocr only** (no Tesseract / Paddle / cloud). Crop the relevant `ui-layout.json` rect, grayscale + binary threshold, then OCR that crop. Do not OCR the full client for username / slot names / ARE YOU SURE?. Scene classify uses the same small region crops (lobby HUD, request sidebar, trade panel, disconnect modal). Fuzzy-match labels (~80% / `OcrButtonLocator.Score`); never `ocrText == "Accept"`.
- **Accept ready vs cooldown is COLOR, not OCR.** MM2 Accept is bright green; cooldown is gray/dark. Sample `acceptRegion` (a ~100×50 px box around `acceptTrade`). Do not gate `accept_trade` / `trade_accept_requested` on reading “Please wait” vs “Accept”.

---

## A real trade, start to finish

Imagine a site user (example lab: canc2087) in the same VIP as the Windows bot (example lab: opbloxbm). `on_connect` only means “I’m the bot, here’s the password, I’m online.” It is not a trade.

1. **Agent starts.** Env `BOT_ID` + `BOT_AUTH_TOKEN` → Nest bootstrap (cookie, placeId, linkCode, wsUrl) → mint auth ticket (~30s, same VPN IP as Player) → `roblox-player:` launch → wait for a visible window → **resize client to 1280×720** → Windows.Graphics.Capture that window (halt on WGC failure) → WebSocket `on_connect` → ~250ms vision ticks + receive loop. If Nest watch-restarts, `/bot` drops and the **agent process exits**; Player MAY keep running, undriven. Relaunch the agent after a dropped socket. Do not relaunch only because `Trade` / `BotTrade` rows changed.
2. **Lobby mode once.** When the screen looks like the MM2 lobby, click **Server** (bottom-left HUD), wait ~450ms, click **Lobby** in Modes. Once per process. Returning to lobby after a trade MUST NOT repeat this. After that, idle lobby MUST NOT move the mouse.
3. **User joins the VIP.** The Windows agent does **not** emit `player_joined` from lobby OCR (`{username} joined you` / chat `joined the experience`). Nest adopts the trade from `trade_started` after the trade window opens.
4. **User sends a trade request.** MM2 copy is **“NEW TRADE REQUEST FROM:”** on a **right-edge sidebar**, not a center popup. Eyes look for that text (not the lobby setting “Trade Requests: ON”). Hands click **Accept** on that sidebar.
5. **Trade window opens.** Crop + OCR the name next to THEIR OFFER (`usernameRegion`). Fuzzy-match / resolve it to a Roblox user id. Send `trade_started` once. Nest looks up the site Trade by that Roblox id. If it does not match the site `Trade.user`, Nest will not adopt the leg.
6. **Nest is the brain.** Check inventories. Tell the agent: add items (`add_items_to_trade` — type in search, click first slot). Chat is **not** automated (`send_user_message` soft-fails).
7. **~5 second cooldown.** After either side adds an item, Accept turns **gray**. The agent MUST NOT click Accept while that region is gray. The bar retriggers on every add. Green = clickable.
8. **Accept the trade.** Only if slots AllAgreed (icon hash + fuzzy OCR) and Accept is **green**. Click Accept, wait 250ms, then **ARE YOU SURE?** at the same point (confirm OCR is the Accept crop, not a full-frame read).
9. **Window closes.** Emit the close / cancel / complete path that replaces Lua’s settlement journal (inventory snapshot after the window closes). Claim popup exists in the layout map but is **not** auto-clicked.

If any step fails, later steps never run. That is why “connected fine, did nothing” is usually a missed request Accept, a wrong username, an empty catalog, or a dropped socket — not “the brain forgot the offer.”

---

## Lifecycle (implementer)

1. Load `BOT_ID` + `BOT_AUTH_TOKEN`. Optional env stubs: README.
2. `GET /internal/bots/:botId/bootstrap` with `Authorization: Bearer <BOT_AUTH_TOKEN>`. WINDOWS-only. Body: cookie, `placeId`, `linkCode`, `wsUrl`, `authToken`. Cookie comes from `getValidatedCookie` (Roblox must accept it).
3. Unless `BOT_SKIP_LAUNCH`, mint a ticket and launch the Player. Wait until `RobloxPlayerBeta` has a visible HWND (launcher PID may exit first). Resize the client to 1280×720; halt if that fails. `BOT_SKIP_LAUNCH=true` is WebSocket only with **no window** — useless for vision.
4. Connect `ClientWebSocket` to `wsUrl` (default `ws://127.0.0.1:3000/bot`). Send `on_connect` with bot id and auth token.
5. Run **receive** and **vision** until either ends. If Nest closes the socket, the agent process exits. If WGC capture fails, the agent process exits with `Capture Failed`.

VIP join uses `bot.link_code` (long digits, `?privateServerLinkCode=`). A Roblox share URL `?code=hex&type=Server` is **not** that code.

---

## Login (not cookie planting)

Android still plants `.ROBLOSECURITY` into WebView Chromium sqlite. **Windows Player is a native C++ app**, not a WebView. The agent MUST NOT write:

- Chromium / CEF cookie sqlite under AppData
- `HKCU\Software\Roblox Corporation\Roblox` `.ROBLOSECURITY` (clobbers a human session)

### Auth ticket (required path)

1. `POST https://auth.roblox.com/v1/authentication-ticket` with cookie `.ROBLOSECURITY=…`, `Referer`/`Origin` `https://www.roblox.com`, `User-Agent` `Roblox/WinInet`, `rbxauthenticationnegotiation: 1`, JSON body `{}`.
2. First response supplies `x-csrf-token` (often HTTP 403). Second POST with `X-CSRF-TOKEN` MUST return header `rbx-authentication-ticket`.
3. Ticket is one-shot and expires in ~30s. Mint immediately before launch.
4. Start the Player with `roblox-player:` (not `roblox://`):

```
roblox-player:1+launchmode:play+gameinfo:{ticket}+launchtime:{unixMs}+placelauncherurl:{urlencoded PlaceLauncher.ashx?request=RequestGame&placeId=&linkCode=}
```

Prefer launching `RobloxPlayerLauncher.exe` / `RobloxPlayerBeta.exe` with that URI (`UseShellExecute`) so the process is the Player, not `cmd.exe`. Close extra Players first (singleton mutex). Rapid relaunches MAY produce Roblox **Authentication Failed / Error 429** — wait 15–30 minutes, then **one** launch only. Do not mint tickets in a loop while 429 is showing.

### Network

Ticket mint MUST use the same egress as the Player (same VPN exit as the cookie). If the ISP resets TLS to `auth.roblox.com` (split tunnel Inclusive covering only the Player), the agent MAY fall back to Nest `POST /internal/bots/:botId/auth-ticket` (Nest talks to Roblox through the project proxy). That fallback is a **different IP** and MAY fail join. Prefer putting `BloxSwaps.BotAgent.exe`, `dotnet.exe`, `RobloxPlayerBeta.exe`, and `RobloxPlayerLauncher.exe` on the same VPN path, or `BOT_ROBLOX_PROXY`.

Never log the ticket. HTTP 415 on the ticket POST means a missing `Content-Type: application/json` body.

---

## Perception (screen reader)

Each host tick (~250ms): Capture → **Perception** → Decision → Action → sleep. Next Perception is Verification.

1. Capture the HWND with Windows.Graphics.Capture. If WGC throws or cannot produce a frame, HALT with `Capture Failed` (include the exception). Never PrintWindow.
2. For each OCR read: **crop** the captured frame to the `ui-layout.json` rect (lobby HUD, request sidebar, trade panel, disconnect modal, `usernameRegion`, slot name bands, Accept crop for ARE YOU SURE? only). Convert the crop to grayscale, then a strict **binary threshold** (black text on white). Pass that bitmap to Windows OCR (`Windows.Media.Ocr`). Do **not** add Tesseract, Paddle, or cloud OCR. Do not OCR the full 1280×720 client for username / slots / confirm.
3. Classify scene and emit **UiState** (widgets with boxes, not click points). Product scenes: **Loading**, **Lobby**, **Trading** (Request | Window; may still be `TradeRequest` / `TradeWindow` enum values), **Disconnect**. Inventory as a scene is out; DeviceSelect unused. Layout regions are normalized 0–1 in `fixtures/ui-layout.json` (calibrated at 1280×720).

   OCR matching is **fuzzy** (~80% similar / `OcrButtonLocator.Score` aliases such as `acce`). Never require `ocrText == "Accept"`. Priority (after optional debug color bars used only in tests): **Disconnect** (`error 277` / `reconnect` / `disconnected`) → **TradeRequest** → **TradeWindow** (`Offer` + `Accept` + `Decline`) → Loading → **Lobby** (`Server` + `Modes`, or `Trade Requests` + `Click on a player`, or `WAITING FOR YOUR TURN`) → treat junk as Loading / idle. Do not default a dark/empty capture to Lobby or Disconnect.

   **TradeRequest OCR:** `new trade request` / `trade request from` / `sent you a trade` / `wants to trade`, or Accept+Decline **without** Offer. Do **not** treat the lobby setting `Trade Requests: ON` as a request (bare `"trade request"` was removed because it false-hit that HUD). TradeWindow still requires Accept+Decline+**Offer**.

   The agent logs `[vision] scene=...` when the classified scene changes, and a **~2s heartbeat**. Lab overlay: heartbeat (and each real Action) writes `debug/frames/live-overlay.png` with scene, layout outlines, OCR Accept box, matched template rect, and the click crosshair — writing the overlay MUST NOT move the cursor. Magenta = actual click this tick; green/red pluses = static layout anchors.

4. Perception MUST NOT queue clicks. Decision owns scene policy: TradeRequest accept; Disconnect Reconnect — **once per scene visit**, retry every 2s while the scene stays. **Startup (once per agent lifetime):** Lobby → click **Server**, wait ~450ms, click **Lobby** in Modes. Idle ticks MUST NOT move the cursor.

5. Lobby join OCR is **not** used. Do not emit `player_joined` from `{username} joined you` / `joined the experience`. ObservedPlayers is filled when `trade_started` resolves the trade-window username.

6. Trade window: crop OCR `usernameRegion` → resolve Roblox user id → Decision emits `trade_started` once. Per slot: perceptual hash vs catalog `ItemDetails.image` **and** fuzzy OCR name. **Both MUST agree** to emit a named `trade_updated`. Catalog: bootstrap `catalog` and/or `BOT_CATALOG_PATH`. Empty catalog ⇒ slots cannot agree ⇒ no named `trade_updated` ⇒ Nest MAY never send `accept_trade`.

7. When the scene leaves TradeWindow for Lobby / Loading, emit the close/cancel path that replaces Lua’s settlement journal.

Do **not** invent Disconnect from a dark/black frame (average-color → 277 was removed). Classify Disconnect from the real Error 277 modal (Leave / Reconnect). Nest MUST NOT `restartBot` on WINDOWS disconnect (that terminated `/bot`).

---

## Decision + Action (window interaction)

**Decision** emits `InputAction` verbs (`Click` target widget id, `TypeText`, `Wait`; types may include `DoubleClick` / `Move` / `MouseDown` / `MouseUp` / `PressKey` for later). `Click` = center of that widget’s box. Nest `bot_action` is an intent into the same planner — Nest protocol unchanged.

**Action** is `IInputController` (today `SendInputClicker`):

1. If the Player is not already foreground: `AttachThreadInput` this thread to the current foreground thread and to the Player thread (skip a thread equal to self), `ShowWindow(SW_RESTORE)` only if `IsIconic`, `BringWindowToTop` + `SetForegroundWindow`, sleep 40 ms, verify `GetForegroundWindow`. Detach in `finally`. On mismatch log `[click] foreground retry` and try once more; if still mismatched log `[click] foreground unverified` (actual HWND) and continue. Failed attach logs `[click] attach failed lastError=` and still continues.
2. Map the click point (0–1, from widget center) through the client rect → screen pixels (`GetClientRect` + `ClientToScreen`). No extra DPI scale.
3. Map screen pixels → virtual-desktop 0–65535 (`VirtualDesktopAbsolute` + `GetSystemMetrics(SM_*VIRTUALSCREEN)`).
4. Three separate `SendInput` calls: MOVE|ABSOLUTE|VIRTUALDESK, dwell 60 ms, LEFTDOWN 30 ms, LEFTUP, then 50 ms before return.

This is the **real OS cursor**, not a Roblox remote. `SendInput` MUST run only when Decision emitted an Action this tick. Empty ticks must leave the mouse alone. Overlay writes MUST NOT call the input controller. Magenta crosshair and `[click]` log lines are intent, not proof the GUI received the click. **Verification** is the next tick’s UiState vs Decision’s `ExpectedUi` — not `SendInput`’s return value.

No memory write, no Lua, no executor.

Nest `bot_action` maps through Decision (today partly `TradeActionMapper`; target is one Action Planner):

| Action | Behavior |
|---|---|
| `add_items_to_trade` | Search/click in the **trade-window** left panel; repeat for quantity |
| `accept_trade` | Sample Accept **color**. If gray/dark: no click, `bot_action_response` with the same `messageId`, `success: false`, `data.pending: true`. If green: click Accept, wait 250ms, click `confirmAccept` (ARE YOU SURE). Host polls color up to ~8s before sending pending. |
| `decline_trade` | Decline |
| `cancel_trade` | Cancel (same point as Decline in the trade window) |
| `get_user_inventory` | Snapshot from vision (not Lua journal) |
| `send_user_message` | Soft-fail (`chat UI not automated`) |
| `get_all_players` | Observed players only; do not invent ids |
| `send_trade_request` | Unmapped / soft-fail |

Every `bot_action` MUST be answered with `bot_action_response` using the **same** `messageId`. Nest `bot_action` clicks do not print `[click]`; vision auto-clicks do (`[click] server`, `[click] lobby_mode`, `[click] trade_request_accept`, …).

---

## MM2 trade UI

Percentages live in `fixtures/ui-layout.json` (0–1 of a **1280×720** client). Recalibrate after UI patches.

- **Lobby mode (startup):** bottom-left HUD is Radio | Modes | **Server** | EVENT (`server` ~0.066, 0.979). Then **Lobby** in Server Settings → Modes (`lobbyMode` ~0.426, 0.567, or OCR/template on that frame).
- **Add items** from the **left panel of the trade window** (Weapons / Pets / Search), not the lobby crate. `inventoryGrid` / search / first-slot clicks are that left panel. The lobby crate (`inventoryOpen`) is a separate mid-left HUD icon. A connect-time inventory snapshot that clicks the crate then hashes the **trade-window** grid is a lie (often `items: []` that Nest still logs as “Successfully synced”).
- **Accept cooldown:** after **either** side adds an item, Accept turns **gray** for **~5 seconds**. `accept_trade` waits until the Accept region is **green** (timeout 8s). `trade_accept_requested` MUST NOT fire while that region is gray. Do not decide this from OCR spelling of Please wait / Accept.
- **Trade window Accept** sits **above** Decline (same column, right side of the panel). After Accept, the same green control’s label becomes `ARE YOU SURE?`. Click Accept then `confirmAccept` (same coordinates). After confirm it turns gray (`YOU HAVE ACCEPTED` / Cancel); Decline remains.
- **Inbound request** is a **right-edge sidebar**: Accept **left**, Decline **right**. Y moves with the packed player list (2-player vs full server). A long-list 1080p calibration (~0.893, 0.365) on a short list hits the **sky**. Current layout fallback: Accept ~0.897, 0.255 / Decline ~0.967, 0.255.
- **Claim popup:** after the window closes, MM2 may show centered `Claim (n/m)` (`claimPopup`). Not auto-clicked; no `bot_action` maps to it.
- **Disconnect (Error 277):** centered Roblox modal, Leave **left** / Reconnect **right**. Vision auto-clicks Reconnect once per visit and emits `disconnect_modal`. Leave is not auto-clicked.

### Why string OCR was not used to aim buttons

Full-frame OCR already runs every ~250ms, but the first adapter kept only the concatenated string for scene classify and dropped word boxes. String hits are also noisy (`Acce t` not `Accept`). Fixed 0–1 points were cheaper until the sidebar Y moved. Green/red clustering is a halfway fix for that sidebar.

Button PNGs under `debug/layout-measure/` (and Desktop lobby crops) were first used **offline** to measure JSON points. They help at runtime **if they are matched every tick**. Live templates: `fixtures/templates/` (`trade-request-accept.png`, `trade-request-decline.png`, `lobby-mode.png`, `server.png`).

### Live aim (TradeRequest Accept) — Perception boxes

Perception picks the **button box** (not a click point):

1. **OCR word boxes** (0–1 of the frame). Fuzzy word (accept / acce / decline / lobby / server). Trade-request Accept prefers the right strip (`x > 0.75`) so lobby `Trade Requests: ON` is not clicked. Prefer a compact pill box over a tall sidebar card.
2. **Template match** (normalized cross-correlation) against `fixtures/templates/`.
3. **Green/red cluster** (`TradeRequestButtons.TryLocate`) for the inbound sidebar only.
4. **`ui-layout.json`** as the last fallback (layout-sourced widget box).

Decision then emits `Click` at the **center** of that box. Overlay may draw the OCR Accept box and the matched template rect on `live-overlay.png`.

Lobby **Server** / **Lobby** skip clustering: OCR → template → layout. Disconnect **Reconnect**: OCR (`reconnect` / `reconn`) → layout.

---

## WebSocket

Same JSON as Lua. Schemas: `apps/bot/src/modules/websocket/schemas/`. Shapes: `BloxSwaps.BotAgent.Contracts` + `MessageFactory`.

**Agent → Nest**

- `on_connect` (`id` / `botId` = Roblox user id string, `authToken`)
- `trade_started`, `trade_updated` (agreed slots only), `trade_accept_requested`
- `trade_cancelled` / `trade_completed` as the window close path allows
- `disconnect_modal` if that scene is classified
- `bot_action_response`

Windows does **not** emit lobby `player_joined`. Nest still accepts that event from Android Lua. On Windows, identity is the trade-window username on `trade_started`.

**Nest → Agent**

- `bot_state_update` — `currentBotTradeId` (JSON `null` clears; missing key leaves previous)
- `bot_action`

Delivery is best-effort (see TRADE_FLOW.md). A dropped socket ends the agent; it MUST NOT pretend the trade machine is still attached.

`proxy.bloxswaps.com` DNS failures on a lab machine are Nest **presence** noise. They are not the `/bot` click path and are not fatal for vision.

---

## Isolation (later)

Auth ticket avoids clobbering a human `.ROBLOSECURITY`. Cache/logs still go to `%LOCALAPPDATA%\Roblox`. For human + bot side-by-side: Sandboxie-Plus (virtual FS, registry, mutex). Env-only `LOCALAPPDATA` isolation does not bypass the mutex.

---

## How to watch a lab run

| Place | What you see |
|---|---|
| Agent terminal | `[vision] scene=` on change; ~2s heartbeat; `[click] name` on auto-clicks |
| Overlay PNG | `apps/bot-agent/debug/frames/live-overlay.png` (refresh it) |
| Nest (`pnpm dev:bot`) | `on_connect`, `trade_started`, add-items / accept actions. Watch `trade_started` (not lobby `player_joined`). Ignore presence ENOTFOUND stacks |
| Prisma Studio | `cd packages/database && pnpm studio` — `bot`, `bot_cookie`, `trade`, `bot_trade`, `user`. Do not paste cookies into chat |

Do not treat a live login as a unit-test pass. Offline tests: `dotnet test` in `apps/bot-agent`.

---

## Known gaps

These are part of the contract until they are closed — not forgotten todos.

- **One completed site BotTrade on Windows** is the original lab goal. The path dies if request Accept misses (debounce then stuck), if `trade_started` never fires, if Nest watch-restarts the socket, or if catalog is empty so slots never agree.
- **Catalog** is often missing from bootstrap. Without hashed Nova / Gingerblade (etc.) images, adding by typing the name can still work; the last Accept may never fire.
- **`get_user_inventory` on connect** often snapshots the wrong grid (lobby crate click + trade-window crop) and returns `[]`. Nest treating empty as “synced” is a lie and can cancel later when bot items are “missing.”
- Claim popup: mapped, not clicked.
- Chat send and `send_trade_request`: not automated.
- Overlay idle ticks may still draw **JSON fallback** pluses, not a live cluster, unless a click is happening that tick.
- Optional later: in-memory OCR bitmap (no temp PNG); retry Accept if the scene is still TradeRequest after a miss.

---

## Out of scope

- N windows per host
- Chromium cookie DB / registry cookie plant
- Chat send, `send_trade_request`
- Treating a live login as a unit-test pass
- A second OCR engine
- Real packed MM2 PNG scene fixtures (folders may still have placeholders)

---

## Lab pointers (no secrets)

How to run: [README.md](./README.md). Nest trade semantics: `apps/bot/TRADE_FLOW.md`.

Example Windows bot row (ids only — cookie stays in `bot_cookie`):

- Bot username / Roblox id: opbloxbm / `5305925299`
- Place: MM2 `142823291`
- Counterparty: canc2087 / `7730084530`
- `runtime=WINDOWS`, `lobbyOwner=false`, `adb_port` null

Do not print cookies or `BOT_AUTH_TOKEN` in this file, in `launchSettings.json`, or in chat.
