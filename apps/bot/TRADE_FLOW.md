# Bot Trade Flow

## Architecture Overview

Three layers of state that must stay in sync:

```
Lua (Roblox game)  <--WebSocket-->  API (Node.js)  <--Prisma-->  Database
   botState                         BotState (in-memory)          BotTrade / Trade
   - shouldAcceptRequests           - currentTrade                - status: IN_PROGRESS
   - currentBotTradeId              - tradeId, userId, items        COMPLETED, CANCELLED
   - lastTradeSnapshot
```

**Per-bot event queue** in `EventManagerService` serializes `trade_*`, `player_left`, and `on_connect` events so handlers for the same bot never overlap.

---

## How a Trade Works (User Perspective)

The web app creates a parent Trade with one or more BotTrades. Each BotTrade specifies which items the user gives and which items the bot gives. The user then joins the bot's Roblox game server and initiates the in-game trade.

### What happens in-game

Roblox MM2 has a built-in trade UI. When a trade opens between the user and the bot:

1. **Trade opens** — both players see an empty trade window
2. **Both sides add items** — the bot adds its items automatically (via `add_items_to_trade`), the user adds theirs manually by clicking items in the trade UI
3. **Every item change fires `UpdateTrade`** — Roblox notifies both clients whenever either side adds or removes an item. This is how the API tracks what's in the trade window in real-time
4. **User clicks accept** — this fires `AcceptTrade` with `complete=false`, which is the "I'm ready" signal. The API validates the items match the expected trade, then tells the bot to accept too
5. **Both sides accepted** — Roblox fires `AcceptTrade` with `complete=true` and the items transfer. Or if either side declines at any point, `DeclineTrade` fires

### What the bot does vs what the user does

| Action | Who does it | How |
|---|---|---|
| Open trade | User sends trade request, bot auto-accepts | Lua's `AcceptRequest:FireServer()` loop |
| Add bot items | Bot (automatic) | API sends `add_items_to_trade` action to Lua |
| Add user items | User (manual) | User clicks items in Roblox trade UI |
| Tell user what to add | Bot (chat message) | API sends `ITEMS_NEEDED` message via Lua |
| Accept trade | Both | User clicks accept first, API tells bot to accept after validation |
| Decline trade | Either side | User clicks decline, or API tells bot to decline |

---

## Happy Path: Single Bot Trade

```
USER (in Roblox)        LUA (bot client)            API (Node.js)                  DATABASE
 │                       │                           │                              │
 │  sends trade request  │                           │                              │
 │  to bot in-game       │                           │                              │
 │──────────────────────>│                           │                              │
 │                       │  AcceptRequest:FireServer  │                              │
 │                       │  (shouldAcceptRequests=    │                              │
 │                       │   true, auto-accept loop)  │                              │
 │                       │                           │                              │
 │  ┌──────────────────────────────────────────┐     │                              │
 │  │ TRADE WINDOW OPENS (both sides empty)    │     │                              │
 │  └──────────────────────────────────────────┘     │                              │
 │                       │                           │                              │
 │                       │  StartTrade fires         │                              │
 │                       │  ─ clears botTradeId      │                              │
 │                       │  ─ snapshots both          │                              │
 │                       │    inventories             │                              │
 │                       │                           │                              │
 │                       │  trade_started ──────────>│  QUEUED                      │
 │                       │                           │                              │
 │                       │                           │  resolveTradeContext          │
 │                       │                           │  ─ look up bot, userTrade,   │──> findFirst
 │                       │                           │    botTrade from DB           │<── BotTrade
 │                       │                           │                              │
 │                       │                           │  assertNoFraud ──────────────│──> check balance
 │                       │                           │  assertExecutionOrder        │
 │                       │                           │  (parallel, fast guards)      │
 │                       │                           │                              │
 │                       │  bot_state_update <───────│  sendStateUpdate             │
 │                       │  (currentBotTradeId=X)    │  (only after guards pass)     │
 │                       │                           │                              │
 │                       │                           │  assertUserInventory          │
 │                       │                           │  (does user own the items     │
 │                       │                           │   they're supposed to give?)   │
 │                       │                           │                              │
 │                       │                           │  assertBotInventory           │
 │                       │                           │  (does bot own the items      │
 │                       │                           │   it's supposed to give?)      │
 │                       │                           │                              │
 │                       │                           │  initTradeState              │
 │                       │                           │  ─ sets in-memory state       │
 │                       │  bot_state_update <───────│  ─ shouldAcceptRequests=false │
 │                       │                           │                              │
 │                       │  add_items_to_trade <─────│  addBotItemsAndNotify        │
 │  ┌──────────────────────────────────────────┐     │                              │
 │  │ Bot's items appear in the trade window   │     │  sends "items needed" chat   │
 │  │ User sees chat: "Please add: 2x Seer"   │     │  message to user             │
 │  └──────────────────────────────────────────┘     │                              │
 │                       │                           │  startTradeTimeout           │
 │                       │                           │                              │
 │  user adds items      │                           │                              │
 │  (clicks items in     │                           │                              │
 │   trade UI)           │                           │                              │
 │──────────────────────>│                           │                              │
 │                       │  UpdateTrade fires        │                              │
 │                       │  (every item add/remove)  │                              │
 │                       │  trade_updated ──────────>│  QUEUED (waits for started)  │
 │                       │                           │  validates botTradeId match   │
 │                       │                           │  updates userItems/botItems   │
 │                       │                           │  in memory                    │
 │                       │                           │                              │
 │  (user may add/remove │                           │                              │
 │   items multiple      │  trade_updated ─────────>│  (each change = new event)   │
 │   times)              │  trade_updated ─────────>│                              │
 │                       │                           │                              │
 │  clicks accept        │                           │                              │
 │──────────────────────>│                           │                              │
 │                       │  AcceptTrade fires        │                              │
 │                       │  (complete=false)         │                              │
 │                       │  ─ GetTradeStatus to      │                              │
 │                       │    capture final items     │                              │
 │                       │  trade_accept_requested──>│  QUEUED                      │
 │                       │                           │  validates botTradeId match   │
 │                       │                           │  checks: user items correct?  │
 │                       │                           │  checks: bot items correct?   │
 │                       │                           │  checks: no fraud?            │
 │                       │                           │                              │
 │                       │                           │  IF items wrong:              │
 │                       │                           │    sends "items needed" or    │
 │                       │                           │    "remove extra items" msg   │
 │                       │                           │    (does NOT accept yet)      │
 │                       │                           │                              │
 │                       │                           │  IF items correct:            │
 │                       │  accept_trade <───────────│    acceptTrade               │
 │                       │                           │                              │
 │  ┌──────────────────────────────────────────┐     │                              │
 │  │ TRADE COMPLETES — items transfer         │     │                              │
 │  │ User gets bot's items, bot gets user's   │     │                              │
 │  └──────────────────────────────────────────┘     │                              │
 │                       │                           │                              │
 │                       │  AcceptTrade fires        │                              │
 │                       │  (complete=true,           │                              │
 │                       │   receivedItems=[...])     │                              │
 │                       │  trade_completed ────────>│  QUEUED                      │
 │                       │                           │                              │
 │                       │                           │  resolveTradeState            │
 │                       │                           │  (botTradeId matches memory)  │
 │                       │                           │  cancelTradeTimeout           │
 │                       │                           │                              │
 │                       │                           │  completeBotTrade ───────────│──> BotTrade=COMPLETED
 │                       │                           │  (settles user balance)       │    user.siteBalance += net
 │                       │                           │                              │
 │                       │                           │  THEN (sequential, not        │
 │                       │                           │  parallel):                   │
 │                       │                           │  informIfMoreTrades           │
 │                       │                           │                              │
 │                       │                           │  clearBotTrade(botId, X)      │
 │                       │  bot_state_update <───────│  shouldAcceptRequests=true    │
 │                       │                           │                              │
 │                       │  resumes auto-accept loop │                              │
```

### The accept request validation loop

When the user clicks accept, the API doesn't blindly accept. It checks the current trade window contents:

- **Missing items** — user hasn't added enough. Bot sends a chat message listing what's still needed. User can add more and click accept again.
- **Extra items** — user added items that aren't part of the trade. Bot sends a message asking to remove them.
- **Bot items mismatch** — bot's own items in the trade window don't match what was expected (shouldn't happen normally). Trade is declined.
- **Fraud detected** — item values changed or user balance is suspicious. Trade is declined.
- **All correct** — bot accepts, trade completes.

---

## Key Design Rules

### Guards run before state is set

```
resolveTradeContext          ← DB lookup
assertNoFraud + assertExec   ← fast guards (parallel) — if these throw, no botTradeId sent to Lua
sendStateUpdate              ← Lua gets botTradeId ONLY after fast guards pass
assertUserInventory          ← slow guard
assertBotInventory           ← slow guard (may fetch live inventory)
initTradeState               ← in-memory state set HERE, not before
```

If any guard fails, `initTradeState` never runs. No in-memory state to clean up.

### Rejection paths are non-blocking

When a guard fails, `rejectTrade` fire-and-forgets the Lua `declineTrade` (don't block the queue for a 30s WebSocket ack) but still awaits `cancelEntireTrade` when a `cancelTradeId` is provided (DB mutation must commit before the next queued handler reads state). Informational Lua/API calls (`sendUserMessage`, `sendFriendRequest`) in `assertExecutionOrder`, `handleMissingItems`, `handleBotMissingItems`, and `handleBotInventoryUnavailable` are also fire-and-forget — they're best-effort UX, not correctness-critical.

This keeps rejected-trade handler time at ~100ms (DB lookup + cancel) instead of 30-60s (waiting for Lua ack + Roblox API), preventing queue stalls that cascade into `trade_id_timeout` for legitimate trades.

### completeBotTrade before informIfMoreTrades

The user must NOT be told to go to the next bot until the DB confirms completion. These run sequentially:

```ts
await Promise.all([fetchAndUpdateUserInventory, completeBotTrade]);  // parallel (independent)
await informIfMoreTrades(tradeState, botId);                         // AFTER completion confirmed
```

### clearBotTrade is guarded

`clearBotTrade(botId, expectedTradeId)` only clears if the in-memory trade matches `expectedTradeId`. This prevents a late handler for trade A from wiping trade B's state.

### Terminal handlers clear only what they processed

- `trade_completed`: clears `resolvedTradeId` (from the resolved trade state)
- `trade_cancelled`: clears `botTradeId` (the trade the handler processed)
- If nothing was resolved/processed, nothing is cleared

---

## Cancellation Flow

Settlement verification runs **synchronously in the queue** with a 5-second timeout to prevent queue stalls.

```
USER                    LUA                         API                            DATABASE
 │                       │                           │                              │
 │  declines trade       │                           │                              │
 │──────────────────────>│                           │                              │
 │                       │  DeclineTrade fires       │                              │
 │                       │  trade_cancelled ────────>│  QUEUED                      │
 │                       │                           │                              │
 │                       │                           │  assessTradeSettlement        │
 │                       │                           │  ─ fetches live inventories   │
 │                       │                           │  ─ compares vs snapshots      │
 │                       │                           │  ─ 5 second timeout           │
 │                       │                           │                              │
 │                       │                           │  IF items actually moved:     │
 │                       │                           │    handleAsCompletion ────────│──> BotTrade=COMPLETED
 │                       │                           │    (settles user balance)     │    user.siteBalance += net
 │                       │                           │    informIfMoreTrades         │
 │                       │                           │                              │
 │                       │                           │  IF clean cancel OR timeout:  │
 │                       │                           │    handleAsCancellation ──────│──> BotTrade=CANCELLED
 │                       │                           │    cancelEntireTrade          │    releases reserved items
 │                       │                           │    sends cancel message       │    parent = CANCELLED
 │                       │                           │                              │
 │                       │                           │  clearBotTrade(botId, X)      │
 │                       │  bot_state_update <───────│  shouldAcceptRequests=true    │
 │                       │                           │  Discord alert (if needed)    │
```

**Why the timeout matters:** `assessTradeSettlement` fetches live inventories from the game via two WebSocket round-trips through Lua. In production, these can take 30-50 seconds if the game is slow. Without the timeout, this blocks the per-bot queue — the next `trade_started` can't run, Lua's `waitForBotTradeId` expires, and the user gets stuck. The 5-second bound keeps the queue stall within Lua's tolerance.

**No races:** Everything runs synchronously inside the queue. The handler either completes or cancels the trade — never both, never concurrently with other handlers for the same bot. Rejection paths fire-and-forget the Lua decline and chat messages (best-effort UX), but always await DB mutations (`cancelEntireTrade`) before returning — so the next queued handler sees committed state. No TOCTOU windows.

**No balance duplication:** `completeBotTrade` uses `updateMany({ where: { status: { not: COMPLETED } } })`. If it already ran, a second call matches 0 rows and skips balance settlement.

**No free items:** If verification times out, the trade is cancelled and a Discord alert fires. If items actually moved but verification couldn't detect it (player left, game unresponsive), the `trade_completed` event from Lua (if it arrives) will still process — the queue is released, and `completeBotTrade` can promote CANCELLED → COMPLETED.

**When `trade_completed` never arrives:** This is the one case where items move without DB tracking. It's pre-existing (happened in production before our changes). The Discord alert on verification timeout/failure is the safety net for manual recovery.

---

## Multi-Bot Trade Flow

When a trade requires multiple bots (e.g., user is selling many items across 2-3 bots):

```
Parent Trade (IN_PROGRESS)
  ├── BotTrade 1 (exec order 1, bot A)  ← user trades with this bot first
  ├── BotTrade 2 (exec order 2, bot B)  ← user trades with this bot second
  └── BotTrade 3 (exec order 3, bot C)  ← user trades with this bot third
```

1. User completes trade with bot A
2. `completeBotTrade` marks bot trade 1 as COMPLETED, settles balance for that leg
3. `informIfMoreTrades` (runs AFTER completion confirmed) tells user "next trade is with bot B"
4. User goes to bot B, trade_started fires, execution order check passes
5. Repeat until all legs complete
6. When last leg completes, `completeBotTrade` sees `incompleteBotTradesCount === 0` → marks parent as COMPLETED

### Execution Order Mismatch

If the user goes to bot B before bot A:

```
trade_started on bot B
  → resolveTradeContext finds parent trade
  → assertExecutionOrder: nextPending is bot A, current is bot B → MISMATCH
  → fire-and-forget: declineTrade + sendUserMessage + sendFriendRequest (best-effort UX)
  → throws BEFORE sendStateUpdate
  → Lua has no botTradeId → trade_cancelled sent with nil botTradeId
  → Cancelled handler: no botTradeId → does nothing
  → Parent trade SURVIVES — user can go to bot A and continue
  → Handler returns in ~100ms (DB lookup only), queue stays clear
```

---

## Timeout Flow

```
trade_started
  → startTradeTimeout(botTradeId, userId, botId, seconds)
  → TradeTimeoutTask waits in background

IF trade completes/cancels before timeout:
  → cancelTradeTimeout(botTradeId) stops the task

IF timeout fires:
  → Checks botTrade is still IN_PROGRESS
  → Calls cancelEntireTrade (cancels bot trades, releases reserved items, updates parent)
  → IF nothing was cancelled (trade already completed/cancelled):
      → No-op — does NOT send cancel_trade to Lua
  → IF trades were cancelled:
      → Sends cancel_trade to Lua (best-effort, swallowed on failure)
      → Calls clearBotTrade(botId, botTradeId) directly — does NOT rely on Lua round-trip
```

Note: The timeout task runs outside the per-bot queue. It uses `cancelEntireTrade` which handles DB cancellation, item release, and parent status atomically. If the trade completed between the pre-check and the cancel call, `cancelEntireTrade` finds 0 IN_PROGRESS trades and returns without modifying anything.

---

## WebSocket Disconnect

```
Lua: ws.OnClose fires
  → game:Shutdown() — kills the game, forces clean restart

API: ws.on("close") fires
  → clears BotState (currentTrade: null, isConnected: false)
  → removes connection

Bot service detects bot gone → relaunches fresh game
  → New Lua connects → on_connect (queued, waits for old handlers to drain)
  → Fresh state on both sides
```

---

## State Recovery (trade_completed)

When in-memory state is missing (API restart, bug), `resolveTradeState` tries to recover:

```
1. botTradeId matches in-memory    → fast path (confirmed identity)
2. botTradeId in DB                → direct lookup (confirmed identity)
3. userId + items, single match    → unambiguous recovery (includes CANCELLED trades)
4. userId + items, multiple matches → AMBIGUOUS → throw + Discord alert
5. No items to verify              → can't identify → throw + Discord alert
6. No identifiers at all           → throw + Discord alert
```

Recovery never trusts userId alone — items must verify to distinguish between trades for the same user.

---

## Event Serialization

All of these go through the per-bot queue (one at a time per bot):

| Event | Serialized? | Why |
|---|---|---|
| `trade_started` | Yes | Sets in-memory state |
| `trade_updated` | Yes | Mutates in-memory state |
| `trade_accept_requested` | Yes | Reads in-memory state, triggers game action |
| `trade_completed` | Yes | Reads/clears in-memory state, modifies DB |
| `trade_cancelled` | Yes | Reads/clears in-memory state, modifies DB |
| `trade_id_timeout` | Yes | Reads in-memory state |
| `player_left` | Yes | Mutates in-memory state (sets cancellationReason) |
| `on_connect` | Yes | Creates fresh BotState, must wait for old handlers |
| `player_joined` | No | Read-only, no trade state mutation |
| `debug_log` | No | Logging only |
| `disconnect_modal` | No | Notification only |
| `update_item_details` | No | Inventory sync, independent |
