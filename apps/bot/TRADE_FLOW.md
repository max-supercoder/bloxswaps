# Bot Trade Flow

## Architecture Overview

Three layers of state that must stay in sync:

```
Lua (Roblox game)  <--WebSocket-->  API (Node.js)  <--Prisma-->  Database
   botState                         BotState (in-memory)          BotTrade / Trade
   - currentBotTradeId              - currentTrade                - status: IN_PROGRESS
     (nil = accepting requests)     - tradeId, userId, items        COMPLETED, CANCELLED
   - lastTradeSnapshot
```

**Per-bot event queue** in `EventManagerService` serializes `trade_*`, `player_left`, and `on_connect` events so handlers for the same bot never overlap.

---

## Platform Limitations

The trade system is built around Roblox/MM2 constraints, not around an ideal API.

- **One live trade window at a time per player** - a bot can only be in one in-game trade at once. If the old window does not close cleanly, the next legitimate trade is blocked or collides with stale UI state.
- **Four item slots per side** - one MM2 trade can only carry a small number of distinct item stacks per participant. Large orders must be split into multiple `BotTrade` legs, sometimes across multiple bots.
- **Inbound trade-request signals are not reliable enough to be the source of truth** - the bot cannot depend on a single "someone requested a trade" connection to catch every real request. That is why Lua keeps an optimistic `AcceptRequest:FireServer()` loop and the API validates only after `trade_started`.
- **The game UI is not a transactional system** - Roblox gives us client-side remotes and snapshots, not a durable server-owned trade transaction. Some calls are unavailable or incomplete at exactly the moments we care about most, especially during completion, cancellation, loading, disconnects, and shutdown.
- **WebSocket delivery between Lua and the API is best-effort** - messages can be delayed, dropped, duplicated, or arrive after reconnect. A single message is never treated as enough to prove the full state transition happened everywhere.

### What "wrong" or misleading events means here

When this doc talks about wrong, stale, or misleading events, it does not necessarily mean Roblox is broken. It means the signal is wrong for our backend state machine.

Common examples:

- `trade_started` can be real in-game, but still be the wrong trade for the website flow because the user is on the wrong bot, the execution order is wrong, or fast guards fail before we adopt the trade.
- `trade_cancelled` can arrive even though items actually moved, which is why cancellation runs settlement verification instead of assuming nothing happened.
- `trade_completed` can arrive with missing in-memory context after an API restart, reconnect, or earlier handler failure, which is why completion has recovery logic.
- `trade_updated` or `trade_accept_requested` can show up for a trade the API never accepted as live, or after a later trade already replaced the old one.
- `GetTradeStatus` can be unavailable or stale during close/complete transitions, so the system cannot rely on one last perfect snapshot at the end.
- A Lua event can be valid locally but become useless by the time it reaches the API because the bot reconnected, the game shut down, the player left, or a timeout already resolved the trade.

### Why some constraints force odd behavior

- The bot accepts broadly first and validates later because missing a real request is worse than briefly opening the wrong trade window.
- The API does not trust a trade just because the UI opened. It only adopts the trade after DB lookup, fraud checks, execution-order checks, and inventory guards pass.
- Large trades are decomposed into multiple legs because the game UI cannot express the whole order in one window.

---

## Why So Many Fallbacks Exist

The system has a large number of fallbacks because three separate state machines must agree:

1. Lua state in the live Roblox client
2. API in-memory `BotState`
3. Database `BotTrade` / parent `Trade`

Any one of those layers can be ahead, behind, missing data, or temporarily disconnected. The fallbacks exist to keep one bad signal from permanently wedging the bot or settling the wrong trade.

### The failure model we design for

We assume all of the following can happen in production:

- a legitimate inbound trade request is never observed by the dedicated request listener
- the API declines the wrong trade, but the decline remote does not land immediately
- a terminal Lua event never reaches the API
- the API clears the trade, but the `bot_state_update` back to Lua is lost
- the API restarts or reconnects between `trade_started` and `trade_completed`
- a timeout races with a late completion or cancellation
- the user leaves, the server shuts down, or the game round changes while the trade UI is open
- a late event for trade A arrives after trade B has already started

### How that shows up in the code

- **Optimistic auto-accept in Lua** exists because intake events are unreliable.
- **Fast guards before `initTradeState`** exist so obviously wrong trades can be rejected without poisoning in-memory trade state.
- **Per-bot event serialization** exists so trade handlers do not race each other on the same bot.
- **Timeout tasks** exist because terminal events are not guaranteed to arrive.
- **`clearBotTrade(botId, expectedTradeId)`** is guarded so a late handler for trade A cannot clear trade B.
- **Cancellation settlement verification** exists because "cancelled" does not always mean "no items moved".
- **Completion recovery** exists because the API may need to reconstruct context after restarts or missed earlier state.
- **Best-effort chat, decline, and state-update calls** exist because UX should not stall the correctness-critical queue.

The short version: the fallbacks are not accidental complexity. They are compensating controls around a game UI that can only express one small trade at a time, does not emit perfectly reliable lifecycle events, and is bridged to our backend over another unreliable transport.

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
 │                       │  (currentBotTradeId=nil,   │                              │
 │                       │   auto-accept loop)         │                              │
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
 │                       │  bot_state_update <───────│  ─ currentBotTradeId=X        │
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
 │                       │  bot_state_update <───────│  currentBotTradeId=null       │
 │                       │                           │                              │
 │                       │  resumes auto-accept loop │  (Lua: botTradeId=nil)        │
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

When a guard fails, `rejectTrade` fire-and-forgets the Lua `declineTrade` (don't block the queue for a 30s WebSocket ack) but still awaits `cancelEntireTrade` when a `cancelTradeId` is provided (DB mutation must commit before the next queued handler reads state). The inventory refresh in `handleMissingItems` is also fire-and-forget — best-effort, not correctness-critical.

The bot never messages the user in game. Everything the user learns about a rejected trade comes from the website.

This keeps rejected-trade handler time at ~100ms (DB lookup + cancel) instead of 30-60s (waiting for Lua ack + Roblox API), preventing queue stalls that cascade into `trade_id_timeout` for legitimate trades.

### completeBotTrade before informIfMoreTrades

`informIfMoreTrades` logs which legs are still actionable, so it must read a DB the completion has already committed to. These run sequentially:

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
 │                       │  get_inventory_quantities │  ─ targeted bot-only lookup   │
 │                       │  <────────────────────────│  ─ checks only trade items    │
 │                       │  { quantities }           │  ─ compares vs bot snapshot   │
 │                       │  ─────────────────────────>  ─ 5 second timeout           │
 │                       │                           │                              │
 │                       │                           │  IF all deltas satisfied:     │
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
 │                       │  bot_state_update <───────│  currentBotTradeId=null       │
 │                       │                           │  Discord alert (if needed)    │
```

### How settlement verification works

Verification is **bot-only** using **quantity deltas** — it never fetches the user's inventory.

1. Collect all items involved in the trade (both `expectedUserItems` and `expectedBotItems`)
2. Send a targeted `get_inventory_quantities` action to Lua with just those items
3. Lua reuses `tradeHandler.getUserInventoryFromGame(LocalPlayer)` to get the bot's inventory, then returns quantities for only the requested items (keyed by `name:category`)
4. Compare current quantities against the initial bot snapshot captured at `trade_started`:
   - **Bot gains** (`expectedUserItems`): bot's quantity should have INCREASED by the expected amount
   - **Bot losses** (`expectedBotItems`): bot's quantity should have DECREASED by the expected amount
5. Outcome:
   - `trade_settled` — ALL expected deltas satisfied → promote to completion
   - `partial_settlement` — SOME movement detected → cancel + Discord alert
   - `clean_cancel` — no movement → silent cancel
   - `verification_failed` — lookup errored/timed out → cancel + Discord alert (fail closed)

**Why bot-only:** The bot is always the local player in-game, so its inventory loads instantly. The old approach also fetched the user's inventory, which required a remote player lookup (30-50s if the player is still loading or has left). Removing the user fetch is what makes this fast enough for the 5s window.

**Why quantity deltas, not presence checks:** If the bot started with 3 Snowstorms and should give 1, we check that the count decreased by 1 (3→2), not that "the bot doesn't have a Snowstorm." This handles stacked items correctly.

**Why the timeout still matters:** `get_inventory_quantities` calls `GetFullInventory:InvokeServer` for the bot's own inventory. This is fast under normal conditions (local player), but the 5s timeout remains as a safety net in case the Roblox remote is slow or the game is shutting down.

**No races:** Everything runs synchronously inside the queue. The handler either completes or cancels the trade — never both, never concurrently with other handlers for the same bot. Rejection paths fire-and-forget the Lua decline and chat messages (best-effort UX), but always await DB mutations (`cancelEntireTrade`) before returning — so the next queued handler sees committed state. No TOCTOU windows.

**No duplicate side effects:** `completeBotTrade` uses `updateMany({ where: { status: { not: COMPLETED } } })` and surfaces the result as `botTradePromoted = updated.count > 0`. On a duplicate event, `botTradePromoted` is `false` and the post-transaction block returns early — skipping balance settlement, parent-status recompute, and `settleTradeItemQuantitiesOnComplete` in one shot. (Earlier code only gated balance settlement; inventory and parent-status side effects ran unconditionally.)

**No free items:** If verification times out, the trade is cancelled and a Discord alert fires. If items actually moved but verification couldn't detect it (game unresponsive), the `trade_completed` event from Lua (if it arrives) will still process — the queue is released, and `completeBotTrade` can promote CANCELLED → COMPLETED. When that promotion happens for a single bot trade in a multi-bot parent, the parent is atomically advanced via `updateMany WHERE status = CANCELLED` from CANCELLED → PARTIALLY_COMPLETED. The CAS-style guard means a parent that has already been advanced to COMPLETED or PARTIALLY_COMPLETED by another concurrent handler is never demoted.

**Inventory invariant on the recovery path:** `settleTradeItemQuantitiesOnComplete` decrements `totalQuantity` and clamps `availableQuantity = LEAST(availableQuantity, totalQuantity - decQty)` in a single atomic statement. On the normal path the clamp is a no-op (availability was already reserved at trade creation). On the recovery path — where `releaseReservedItems` had restored availability before the late completion — the clamp restores the `available <= total` invariant. APP-role decrements are now published to the `item:quantity` channel so web clients see the corrected availability (previously only USER-role increments were published).

**When `trade_completed` never arrives:** This is the one case where items move without DB tracking. The Discord alert on verification timeout/failure is the safety net for manual recovery.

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
3. `informIfMoreTrades` (runs AFTER completion confirmed) logs the remaining actionable legs — the website is what tells the user to go to bot B
4. User goes to bot B, trade_started fires, execution order check passes
5. Repeat until all legs complete
6. When last leg completes, `completeBotTrade` sees `incompleteBotTradesCount === 0` → marks parent as COMPLETED

### Execution Order Mismatch

If the user goes to bot B before bot A:

```
trade_started on bot B
  → resolveTradeContext finds parent trade
  → assertExecutionOrder: nextPending is bot A, current is bot B → MISMATCH
  → fire-and-forget: declineTrade (best-effort UX)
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
