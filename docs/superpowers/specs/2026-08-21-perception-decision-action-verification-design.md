# Perception → Decision → Action → Verification

**Date:** 2026-08-21  
**Status:** Draft — pending user review of this file. Code refactor follows only after approval + implementation plan.  
**Branch:** `fix/bot-agent-vision-screen-reader`  
**Product contract:** `apps/bot-agent/SPEC.md` (updated in the same change set).  
**Nest:** **do not change** `apps/bot` protocol, `bot_action` names, or response shapes.  
**Not this branch:** `emu-screen-reader-bot` is a clean tip of `main` only — no vision agent work.

## Goal

Vision must not click. Decouple screen reading from input so later verbs (`DoubleClick`, `Move`, `MouseDown`, `MouseUp`, `TypeText`, `PressKey`, `Wait`) never contaminate OCR/WGC/hash code.

Locked arc (every tick):

**Perception → Decision → Action → Verification**

Example:

1. Perception: `trade_request_accept` widget box `(650,400)–(800,460)` (normalized 0–1 of client).  
2. Decision: `Click` center of that widget.  
3. Action / Input: `Click(725,430)` via `IInputController` (`SendInput` today).  
4. Verification: next tick’s `UiState` (sidebar gone / scene Trading Window) — not `SendInput` return value.

## Current problem

`VisionLoop.TickAsync` mixes classify, aim, debounce, Nest JSON, and `ClickCommand` queues. `AgentHost` only fires `IClicker.Click`. `ButtonAim` emits points. `TradeActionMapper` maps Nest actions to layout points. Click failures get mis-blamed on vision/anti-aliasing.

## Scope

**In**

- Host-owned tick: Capture → Perception → Decision → Action → sleep; next Perception = Verification.  
- `UiState` widgets (id + box + source + optional color). No click points from Perception.  
- One `ActionPlanner` for scene policy + Nest intent.  
- `IInputController` replaces `IClicker`. `SendInput` one backend.  
- Scenes: **Loading**, **Lobby**, **Trading** (phases Request | Window), **Disconnect**.  
- Keep trade-window `OfferFillPlanner` behavior behind planner (`Click` / `TypeText` / `Wait`) so Nest `add_items_to_trade` still works.  
- SPEC + skill lock the arc.  
- Fix `commitlint.config.js` to CommonJS so hooks load rules on Windows (landed with merge).

**Out**

- Inventory **scene** (crate HUD as `SceneKind.Inventory`). Later.  
- Nest / `/bot` protocol changes.  
- New add-items UX (keep today’s trade-panel fill).  
- Wiring unused input verbs beyond types + `NotSupportedException`.  
- Changing click diagnose order (coords / foreground / `SendInput` n) — stay Input layer.

## Architecture

```
WGC (HWND 1280×720)
  → Perception     OCR / template / hash / color → UiState
  → Decision       ActionPlanner → InputAction[] + OutboundJson + ExpectedUi
  → Action         IInputController (SendInputClicker today)
  → next Perception = Verification vs ExpectedUi
```

| Layer | Owns | Must not |
|---|---|---|
| Perception | Scene, widgets (boxes), OCR, slots, username crop | Click, SendInput, debounce, Nest intent |
| Decision | Whether / what; Nest outbound JSON; debounce / retry; click = **center of box** | Screen pixels, SendInput flags |
| Action / Input | Box center → client → screen → virtual-desktop; foreground; ClickPrecheck; SendInput | Scene classify, OCR, Nest |
| Verification | Compare next `UiState` to `ExpectedUi` | Treat Input ack as success |

Nest remains the trade brain. Agent never invents offers.

## UiState + widgets

```
UiState { Scene, Widgets[], OcrText, Words[], Slots?, Username? }
UiWidget { Id, Box (NormalizedRect), Source: ocr|template|cluster|layout, Color? }
```

Ids (reuse today’s names): `trade_request_accept`, `disconnect_reconnect`, `server`, `lobby_mode`, `accept_trade`, `confirm_accept`, `decline_trade`, `cancel_trade`, `inventory_search`, `inventory_first_slot` / `inventory_slot`.

Rules:

- Live hit beats layout. Pill vs fat sidebar card stays Perception (emit the **button** box).  
- No live hit: optional `source=layout` box around calibrated layout; else no widget → planner idle.  
- `NormalizedPoint` leaves Perception; only Input after center-of-box.

## InputAction

```
InputVerb: Click | DoubleClick | Move | MouseDown | MouseUp | TypeText | PressKey | Wait
InputAction { Verb, TargetId?, Text?, Key?, Repeat, DelayMs }
```

Ship types for all. Wire now: `Click`, `TypeText`, `Wait`. Others throw until needed.

`Click(TargetId)` = center of that widget’s box in the **same** `UiState` the planner saw. CompactAimFromTop / cluster-lift die with point-aim in Perception.

`ClickCommand` and `IClicker` die.

## Decision policies (same numbers as today)

Priority (first match):

1. Disconnect — `Click(disconnect_reconnect)` once/visit, retry 2s. Nest held.  
2. Trading Request — `Click(trade_request_accept)` once/visit, retry 2s.  
3. Lobby startup — `Click(server)` → `Wait(450)` → `Click(lobby_mode)`; server retry 2s max 3; lobby-mode retry 2s; latch on selected color. Once per process.  
4. Nest intent if gate open (not Disconnect; lobby-mode selected).  
5. Offer fill (queued `add_items_to_trade`) — existing `OfferFillPlanner` as `InputAction`s.

Nest map (no layout points; Nest strings unchanged):

- `accept_trade` — gray Accept → pending (poll ~8s). Green → `Click(accept_trade)` then `Click(confirm_accept)`.  
- `decline_trade` / `cancel_trade` — Click those ids.  
- `add_items_to_trade` — queue fill (trade-window left panel).  
- `get_user_inventory` — keep today’s soft/snapshot reply path without Inventory scene; no new HWND crate flow.  
- `send_user_message` / `send_trade_request` / unknown — same soft-fail strings.

`SceneAutoClick` / `LobbyModeStartup` / `NestClickGate` / `OfferFillPlanner` remain policy helpers. They must not call Input. `TradeActionMapper` point-map dies; response JSON builder can live next to planner.

## Verification

```
ExpectedUi { Scene?, WidgetGone?, WidgetColor?, LobbySelected? }
```

Host/planner: if last tick set `ExpectedUi`, first step of next Plan compares new `UiState`. Miss → retry timers. `SendInput` return and `ClickPrecheck` are Input-layer safety, not GUI success.

## Input controller

`IInputController.Execute(InputAction, UiState)`:

- Resolve `TargetId` in that `UiState`; missing → no send, log, planner retries.  
- Same SendInput path as today (foreground steal, MOVE|ABSOLUTE|VIRTUALDESK, dwell, ClickPrecheck, LEFTDOWN/UP).  
- Overlay must not call Input.  
- Anti-aliasing is OCR-only; never a click-failure explanation.

## Scenes

| Scene | Behavior |
|---|---|
| Loading | Idle |
| Lobby | Startup Server → Lobby mode only |
| Trading Request | Auto-accept sidebar |
| Trading Window | Nest accept/decline/cancel + offer fill; trade_* JSON |
| Disconnect | Auto Reconnect; Nest held |

Drop product `SceneKind.Inventory`. Inventory+Weapons OCR → Loading (idle). DeviceSelect unused. Unknown/junk → Loading.

`Trading` may stay as `TradeRequest` + `TradeWindow` enum values internally if cheaper; product language is one Trading flow with two phases.

## Tests

- Perception: fixtures → `UiState` widgets/boxes. No AutoClicks.  
- Planner: fake `UiState` → `InputAction` + `ExpectedUi`. Move debounce / lobby / NestClickGate cases here.  
- Input: box → center → `VirtualDesktopAbsolute` / ClickPrecheck.  
- Drop Inventory scene cases. Keep Disconnect. Offer fill wrapped as `InputAction`.

## Error handling

- Missing widget → no Input, retry.  
- ClickPrecheck abort → no button events, retry.  
- WGC fail → HALT (unchanged).  
- Nest unknown → same soft-fail JSON.

## Migration sketch

1. Introduce `UiState` / `InputAction` / `IInputController` / `ExpectedUi`.  
2. Split Perception out of `VisionLoop` (rename OK).  
3. Move auto-click + Nest mapping into `ActionPlanner`.  
4. Host tick wires the arc.  
5. Delete `IClicker` / point-emitting aim from Perception.  
6. Update tests; keep Nest protocol green.

## Non-goals / later

- Inventory scene + crate snapshot honesty.  
- Richer Verification DSL.  
- Alternate input backends (PostMessage, etc.) behind `IInputController`.  
- Second OCR engine.
