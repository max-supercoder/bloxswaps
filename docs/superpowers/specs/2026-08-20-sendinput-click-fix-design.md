# SendInput click delivery for the Windows vision agent

**Date:** 2026-08-20
**Status:** Approved design. This document does not change production code. `SendInputClicker.cs` stays as-is until a later implementation plan.
**Branch:** `fix/bot-agent-vision-screen-reader`
**Product contract today:** `apps/bot-agent/SPEC.md` (Hands + locked click decisions). Implementation of this design MUST update that Hands section so the product contract matches the new injector.

## Scope

**In scope (clicker change):** replace the current `SetCursorPos` + bare `mouse_event` LEFTDOWN/LEFTUP path inside `SendInputClicker.Click` with `SendInput` so Roblox’s GUI actually receives a mouse move, then a left click, at the aimed client point. Callers, `IClicker`, idle ticks, overlay dumps, aim, capture, and `/bot` protocol stay the same.

**Follow-up (not a blocker):** stop latching `lobbyMode=done` on the tick that *schedules* `lobby_mode`. Latch only after OCR shows Lobby was selected. Ship the clicker without this.

**Out of scope:** isolation (Sandboxie, second Windows session, per-window cursor), `PostMessage` / `SendMessage` clicks, a second hardware cursor, hotkeys as a substitute for button clicks, changing `TypeText` (`keybd_event`), `AttachThreadInput`, `AllowSetForegroundWindow`, `ShowWindow`, relative 1px “jiggle” moves, UI Automation, injecting into `RobloxPlayerBeta.exe`.

---

## Problem

On a live lab the Windows vision agent aims correctly and logs clicks, but MM2 does not react.

Observed:

- The OS cursor teleports onto Server, Lobby, and trade-request Accept.
- Those controls show **no hover** and **no press**. Lobby stays Classic. The inbound request sidebar stays up.
- Agent logs still print `[click] server`, `[click] lobby_mode`, `[click] trade_request_accept`.
- Heartbeat shows `hwndOk=true` and a working WGC capture. Scene classify and aim are doing their job.
- Magenta crosshair on `debug/frames/live-overlay.png` marks the intended point. That PNG is **not** proof a click landed.

The human and the bot share one OS cursor on the lab desktop. That is still the product rule. The bug is delivery, not “the overlay forgot to click.”

---

## Root cause

`SendInputClicker.Click` today:

1. `SetForegroundWindow(hwnd)` (return value ignored; no `GetForegroundWindow` check).
2. Map layout 0–1 through `GetClientRect` + `ClientToScreen`.
3. `SetCursorPos(screenX, screenY)` — moves the **visible** cursor.
4. `mouse_event(MOUSEEVENTF_LEFTDOWN, 0, 0, …)` then UP after 30 ms.

`SetCursorPos` does not inject `WM_MOUSEMOVE` into the target. `mouse_event` LEFTDOWN/UP with `dx=0, dy=0` is a button pulse at the current pointer with **no move event**. Roblox Player hit-tests hover/click from the input stream, not from the painted cursor. Result: cursor sits on the pill, GUI stays idle.

Secondary (does not replace the missing move):

- Foreground lock on Windows 10/11 can leave Cursor/the terminal focused. Injected clicks then miss Roblox. Current code never verifies foreground.
- `VisionLoop` sets `LobbyModeSelected = true` on the same tick it queues `lobby_mode`. Heartbeat then prints `lobbyMode=done` even when OCR still shows Classic. That masks a miss; it does not cause the miss.

`[click]` in `AgentHost` is printed **before** `IClicker.Click`. Treat it as intent, not delivery.

---

## Architecture

`IClicker` does **not** change:

```csharp
void Click(NormalizedPoint point);
void TypeText(string text);
```

`ClickCommand` (name, 0–1 point, optional type/repeat/delay) does not change. `VisionLoop` and `TradeActionMapper` still emit commands. `AgentHost` still calls `_clicker.Click` only for those commands (vision auto-clicks and Nest `bot_action` bursts). Idle ~250 ms ticks with an empty command list MUST NOT call `Click` or otherwise move the cursor. `OverlayDump.Write` MUST NOT call `IClicker`.

Data flow for a real click:

```
NormalizedPoint (0–1 of HWND client)
        │
        ▼
SendInputClicker  (BloxSwaps.BotAgent exe)
  1. SetForegroundWindow + verify (one retry, then continue)
  2. GetClientRect + ClientToScreen  → screen pixels
  3. VirtualDesktopAbsolute          → 0–65535
  4. SendInput MOVE|ABSOLUTE|VIRTUALDESK
  5. dwell 60 ms
  6. SendInput LEFTDOWN
  7. 30 ms
  8. SendInput LEFTUP
  9. 50 ms
```

Coordinate math lives in **Core** so unit tests can cover it without P/Invoke. The test project references Core only, not the exe.

| Unit | Responsibility | Depends on |
|------|----------------|------------|
| `VirtualDesktopAbsolute` (new, Core) | Screen pixel → virtual-desktop 0–65535. Pure function. | None |
| `SendInputClicker` (exe) | Foreground, client→screen, call the helper, `SendInput` + sleeps | HWND, user32, helper |
| `IClicker` callers | When to click, never how | Unchanged |

Remove `SetCursorPos` and `mouse_event` from `Click`. Do not call both `SetCursorPos` and `SendInput` MOVE (double-move, still no guaranteed `WM_MOUSEMOVE` from `SetCursorPos`). Leave `TypeText` on `keybd_event`.

Name of the class `SendInputClicker` stays. After this change it will actually call `SendInput`.

---

## Coordinate mapping

Layout and vision already speak **HWND client 0–1**, cropped by `ClientFrame.Align` so capture chrome does not shift clicks. Keep that space. Do not remap through the full monitor or the WGC bitmap including the title bar.

**Step A — client 0–1 → screen pixels** (same as today):

- `GetClientRect(hwnd)` → width = `Right - Left`, height = `Bottom - Top`, both at least 1.
- `x = Left + round(point.X * width)`, `y = Top + round(point.Y * height)`.
- `ClientToScreen(hwnd, ref point)`.

The exe is PerMonitorV2 DPI-aware (`app.manifest`). `ClientToScreen` and `GetSystemMetrics(SM_*VIRTUALSCREEN)` are in the same physical pixel space. Do not apply a second DPI scale.

**Step B — screen pixels → SendInput absolute (0–65535 of the virtual screen):**

```
dx = (screenX - SM_XVIRTUALSCREEN) * 65535 / (SM_CXVIRTUALSCREEN - 1)
dy = (screenY - SM_YVIRTUALSCREEN) * 65535 / (SM_CYVIRTUALSCREEN - 1)
```

Win32 metrics: `SM_XVIRTUALSCREEN = 76`, `SM_YVIRTUALSCREEN = 77`, `SM_CXVIRTUALSCREEN = 78`, `SM_CYVIRTUALSCREEN = 79`.

Helper contract (`BloxSwaps.BotAgent.Core.VirtualDesktopAbsolute`):

```csharp
public const int Max = 65535;

public static (int Dx, int Dy) FromScreen(
    int screenX, int screenY,
    int virtualOriginX, int virtualOriginY,
    int virtualWidth, int virtualHeight);

public static int Axis(int screen, int origin, int size);
```

`Axis` rules (locked):

- `size <= 1` → `0`.
- Use `long` intermediates: `(screen - origin) * 65535 / (size - 1)`.
- Clamp the result to `[0, 65535]`.

`SendInputClicker` reads the four metrics at click time (virtual desktop can change if a monitor is plugged in) and passes them into `FromScreen`. Flags on the MOVE event: `MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE | MOUSEEVENTF_VIRTUALDESK`. `VIRTUALDESK` is required so 0–65535 maps across the virtual desktop, including negative `SM_XVIRTUALSCREEN` when a monitor sits left of primary. Omitting `VIRTUALDESK` maps 0–65535 onto the primary monitor only and misses Roblox on any other display.

---

## Foreground handling

Before any `SendInput`:

1. If `hwnd == IntPtr.Zero`, throw `InvalidOperationException("No HWND to click.")` (unchanged).
2. `SetForegroundWindow(hwnd)`, sleep **40 ms**, then `GetForegroundWindow() == hwnd`.
3. On mismatch: log `[click] foreground retry` and repeat step 2 once.
4. If still mismatched: log `[click] foreground unverified` including the actual foreground HWND. **Still run the SendInput sequence.** Do not skip the click. Do not retry forever.

Do not add `AttachThreadInput`, `AllowSetForegroundWindow`, or restore/minimize handling in this change.

---

## Timing

Three **separate** `SendInput` calls (one `INPUT` each). A single array of three events would inject move+down+up with no dwell, which is the same class of bug as today’s instant DOWN/UP.

| Step | Action | Wait after |
|------|--------|------------|
| MOVE \| ABSOLUTE \| VIRTUALDESK | cursor + `WM_MOUSEMOVE` at the button | **60 ms** (locked; allowed band was 50–80 ms) |
| LEFTDOWN | press | **30 ms** |
| LEFTUP | release | **50 ms** (return only after this) |

`MOUSEINPUT`: `time = 0`, `dwExtraInfo = 0`, `mouseData = 0`. LEFTDOWN/LEFTUP do not include MOVE/ABSOLUTE; the pointer is already there from the first event.

`SendInput(nInputs: 1, …, cbSize: Marshal.SizeOf<INPUT>())`. If the return value is 0, throw `InvalidOperationException` including `Marshal.GetLastWin32Error()`. `AgentHost` already catches click exceptions on the vision loop (`[vision] …`) and on `bot_action` (`[click] …`, `success = false`).

---

## Error handling summary

| Failure | Behavior |
|---------|----------|
| No HWND | Throw (unchanged) |
| First foreground mismatch | Log `[click] foreground retry`, `SetForegroundWindow` again, sleep 40 ms, re-check |
| Second foreground mismatch | Log `[click] foreground unverified`, then still `SendInput` |
| `SendInput` returns 0 | Throw with last Win32 error |
| Idle vision tick / overlay write | Must not call `Click` (no new error path) |

---

## Idle ticks and overlay (non-negotiable)

- `SetCursorPos` / `SendInput` / any cursor move runs **only** inside `IClicker.Click`.
- `AgentHost` calls `Click` only when a `ClickCommand` exists.
- Heartbeat overlay (~2 s) and idle ticks MUST leave the mouse where the human left it.
- `live-overlay.png` annotates aim. Success is MM2 hover/press and OCR/scene change, not a magenta crosshair.

---

## Testing

### Unit (CI)

Add `tests/BloxSwaps.BotAgent.Tests/VirtualDesktopAbsoluteTests.cs`. Do **not** call live `SendInput` in CI.

Cases for `Axis` / `FromScreen` (integer division of the formula above):

- Primary 1920×1080, origin (0,0): `(0,0)` → `(0,0)`; `(1919,1079)` → `(65535,65535)`.
- Same surface, `(960,540)` → `(32784, 32797)` because `960 * 65535 / 1919 = 32784` and `540 * 65535 / 1079 = 32797`.
- Monitor left of primary: originX = -1920, width = 3840; `screenX = -1920` → `dx = 0`; `screenX = 1919` → `dx = 65535`.
- `size <= 1` → `0`.
- Screen left of origin or past the far edge → clamped to `0` or `65535`.

Do not add a project reference from tests to the exe.

### Live lab (human eyes)

Pass only if all of these hold after a real Player + agent run. Overlay PNG alone is a fail.

| Check | Pass |
|-------|------|
| Hover | MM2 control highlights during the 60 ms dwell (green pill / mode row) |
| Lobby | After Server then Lobby, Modes shows Lobby selected (not stuck on Classic) |
| TradeRequest | Sidebar Accept dismisses the request; scene becomes TradeWindow; Nest gets `trade_started` |
| Idle | Between clicks, moving the human mouse is not fought by the ~250 ms loop |
| Not proof | `[click]` lines and `live-overlay.png` crosshair |

---

## Files touched (implementation, not this spec)

**Clicker change (do first):**

- Create: `apps/bot-agent/src/BloxSwaps.BotAgent.Core/VirtualDesktopAbsolute.cs`
- Create: `apps/bot-agent/tests/BloxSwaps.BotAgent.Tests/VirtualDesktopAbsoluteTests.cs`
- Modify: `apps/bot-agent/src/BloxSwaps.BotAgent/Input/SendInputClicker.cs` — foreground verify, helper, three `SendInput` calls, remove `SetCursorPos` / `mouse_event` from `Click`
- Modify: `apps/bot-agent/SPEC.md` — locked product decision and Hands: real OS cursor via `SetForegroundWindow` + `SendInput` MOVE\|ABSOLUTE\|VIRTUALDESK then LEFTDOWN/UP; idle ticks still must not move the cursor

`AgentHost.cs` does not change. It already prints `[click]` before `Click`. Foreground retry/unverified lines are logged from `SendInputClicker`.

**Follow-up OCR latch (optional, after clicker):**

- Modify: `apps/bot-agent/src/BloxSwaps.BotAgent.Core/Abstractions.cs` (`BotSessionState`: `LobbyModeAttempts`, `LobbyModesPanelSeen`)
- Modify: `apps/bot-agent/src/BloxSwaps.BotAgent.Core/VisionLoop.cs` (`MaybeSelectLobbyMode`)
- Modify: `apps/bot-agent/src/BloxSwaps.BotAgent.Core/SceneAutoClick.cs` (`LobbyModeStartup`, `MaxLobbyModeAttempts = 3`)
- Modify: `apps/bot-agent/tests/BloxSwaps.BotAgent.Tests/SceneAutoClickTests.cs` and `VisionDebugTests.cs` (they currently assert `LobbyModeSelected` on the click tick)
- Modify: `apps/bot-agent/SPEC.md` lobby-mode sentence if the latch rule changes what “once per process” means in logs

---

## Follow-up: OCR latch for `lobbyMode=done`

Not required to land the clicker. Include in the same implementation plan as a second task so clicker can ship first.

Today `MaybeSelectLobbyMode` sets `State.LobbyModeSelected = true` on the tick that queues `lobby_mode`. Heartbeat `lobbyMode=done` is that flag. A missed click still looks “done” and never retries.

Locked follow-up rule (new fields on `BotSessionState`: `LobbyModeAttempts`, `LobbyModesPanelSeen`; do not reuse `LastAutoClickName`, which later clicks overwrite):

1. When `ModesPanelVisible(modesOcr)` is true, set `LobbyModesPanelSeen = true`.
2. Queue `lobby_mode` **without** setting `LobbyModeSelected`. Increment `LobbyModeAttempts`.
3. On a later Lobby tick, set `LobbyModeSelected = true` only when `LobbyModeAttempts > 0`, `LobbyModesPanelSeen` is true, and `ModesPanelVisible` is **false** (panel was open, then dismissed — MM2 accepted the pick). Heartbeat then shows `done`.
4. If the panel is still visible 2000 ms after the last `lobby_mode` click, issue another `lobby_mode` (OCR → template → layout). Cap at `MaxLobbyModeAttempts = 3`. After the cap, leave `LobbyModeSelected` false (`pending`) rather than lying `done`.
5. If the Modes panel was never seen (blind click after max Server attempts), do **not** latch on “panel closed.” Stay `pending` until a later tick actually saw the panel open and then closed.
6. Returning to Lobby after a trade still MUST NOT restart Server → Lobby once latched. Unlatched pending may still finish the sequence.

Update tests that assert `LobbyModeSelected == true` on the `lobby_mode` click tick: that tick stays `false`; a following tick with `LobbyModesPanelSeen` and Modes OCR not visible becomes `true`.

---

## Deferred: isolation

Sandboxie, a second Windows session, or a “cursor per window” are not part of this fix. Windows has one cursor per input desktop; `SendInput` always moves that cursor. Isolation can later give a second Player (mutex / `%LOCALAPPDATA%`) or a second session with its own cursor; it does not replace MOVE+DOWN/UP, and this change’s injector stays the same inside a sandbox.

---

## Explicit non-goals (repeat)

- `PostMessage` / `SendMessage` / Control-ID clicks (Roblox ignores background clicks).
- Replacing button clicks with hotkeys (Server / Lobby / Accept are on-screen controls).
- Changing `TypeText` or search typing.
- N windows per host, Sandboxie launch, HWND filtering by box.
- Treating overlay PNG or `[click]` logs as a test pass.
- Relative mouse jiggle, `AttachThreadInput`, or restoring a minimized window.
