# Foreground steal so SendInput clicks reach MM2

**Date:** 2026-08-20
**Status:** Draft — pending user review. Does not change production code until an implementation plan runs.
**Branch:** `fix/bot-agent-vision-screen-reader`
**Depends on:** `docs/superpowers/specs/2026-08-20-sendinput-click-fix-design.md` (already implemented).
**Product contract:** `apps/bot-agent/SPEC.md` Hands + locked click decisions. Implementation MUST update Hands step 1 so the steal is the documented path.

## Scope

**In scope:** make `SendInputClicker.EnsureForeground` actually put the Roblox Player HWND in the foreground when Cursor (or any other window) holds it, then keep the existing three `SendInput` calls. Callers, `IClicker`, idle ticks, overlay, aim, capture, coordinate math, and `/bot` stay the same.

**Out of scope:** re-doing `VirtualDesktopAbsolute` / MOVE|ABSOLUTE|VIRTUALDESK, isolation (Sandboxie / second session / per-window cursor), `PostMessage` / `SendMessage`, Alt `keybd_event` unlock, `AllowSetForegroundWindow`, `HWND_TOPMOST`, relative 1px jiggle, hotkeys as button substitutes, changing `TypeText`, OCR latch for `lobbyMode=done`, injecting into `RobloxPlayerBeta.exe`.

---

## Problem

SendInput MOVE + LEFTDOWN/UP is in the tree. On a live lab the agent still logs clicks and Cursor still keeps focus.

Observed ([prior session](2d715ace-973a-46b1-a1d6-f52e90209038)):

- `[click] foreground unverified hwnd=2818254`
- Player HWND was `2493364`
- No MM2 hover, no press. Lobby stayed Classic. Sidebar Accept stayed up.
- Overlay PNG and `[click] lobby_mode` still printed. Those are intent, not delivery.

Windows 10/11 foreground lock: a background process calling `SetForegroundWindow` is ignored unless it already owns the foreground, was given permission, or shares the foreground thread’s input queue. The vision agent is launched from Cursor, so Cursor is almost always the foreground process. Two `SetForegroundWindow` + 40 ms sleeps do nothing. SendInput then injects into whatever is actually active (Cursor), or Roblox ignores the click because the Player is not the active window.

Missing MOVE was the previous bug. This remaining bug is **activation**.

---

## Root cause

`EnsureForeground` today:

1. `SetForegroundWindow(hwnd)`, sleep 40 ms, `GetForegroundWindow() == hwnd`
2. On mismatch: log `[click] foreground retry`, repeat once
3. On second mismatch: log `[click] foreground unverified hwnd=` + actual HWND, **then still SendInput**

There is no `AttachThreadInput`. The retry cannot beat the foreground lock. The continue-on-unverified policy is correct for an already-focused Player; it does not fix Cursor stealing focus.

---

## Architecture

One class, one method: `SendInputClicker.EnsureForeground` / `TrySetForeground`. No new Core type. Tests project still must not reference the exe. `AgentHost.cs`, `Abstractions.cs`, `VisionLoop.cs`, `OverlayDump.cs`, `VirtualDesktopAbsolute.cs` stay untouched.

`Click` data flow after this change:

```
NormalizedPoint (0–1 HWND client)
        │
        ▼
SendInputClicker
  1. EnsureForeground (steal if needed, then verify)
  2. GetClientRect + ClientToScreen
  3. VirtualDesktopAbsolute + SM_*VIRTUALSCREEN
  4. SendInput MOVE|ABSOLUTE|VIRTUALDESK, 60 ms
  5. SendInput LEFTDOWN, 30 ms
  6. SendInput LEFTUP, 50 ms
```

Steps 2–6 are already implemented. This design only changes step 1.

---

## Foreground sequence (locked)

`EnsureForeground(hwnd)`:

1. If `hwnd == IntPtr.Zero`, the existing `Click` throw still happens before this method; do not duplicate it.
2. Call `TrySetForeground(hwnd)`. On success, return.
3. Log `[click] foreground retry`.
4. Call `TrySetForeground(hwnd)` again. On success, return.
5. Log `[click] foreground unverified hwnd=` + `GetForegroundWindow()`. Do **not** return early. `Click` still runs SendInput.

`TrySetForeground(hwnd)`:

1. If `GetForegroundWindow() == hwnd`, return true. No attach.
2. Snapshot:
   - `fg = GetForegroundWindow()`
   - `self = GetCurrentThreadId()`
   - `fgThread = GetWindowThreadProcessId(fg, …)` when `fg != IntPtr.Zero`, else `0`
   - `targetThread = GetWindowThreadProcessId(hwnd, …)`
3. `AttachThreadInput(self, fgThread, true)` when `fgThread != 0` and `fgThread != self`. Remember whether it succeeded.
4. `AttachThreadInput(self, targetThread, true)` when `targetThread != 0` and `targetThread != self` and `targetThread != fgThread`. Remember whether it succeeded.
5. If `IsIconic(hwnd)`, `ShowWindow(hwnd, SW_RESTORE)` (`9`). Do not restore a non-minimized window. Do not `SW_SHOW` / `SW_MAXIMIZE`.
6. `BringWindowToTop(hwnd)` then `SetForegroundWindow(hwnd)`. No `HWND_TOPMOST`. No `AllowSetForegroundWindow`. No Alt key.
7. Sleep **40 ms**. Success = `GetForegroundWindow() == hwnd`.
8. **`finally`:** detach only attachments that succeeded, target first then foreground, `AttachThreadInput(..., false)`. Never skip this.

If an `AttachThreadInput(..., true)` returns false, log `[click] attach failed lastError=` + `Marshal.GetLastWin32Error()` and continue the rest of `TrySetForeground` (still Bring/SetForeground/sleep/check). A failed attach must not skip SendInput.

DllImports added on `SendInputClicker` only: `AttachThreadInput` (user32, `SetLastError = true`), `GetWindowThreadProcessId` (user32), `GetCurrentThreadId` (kernel32), `BringWindowToTop`, `IsIconic`, `ShowWindow`. Do not remove `SendInput` / `GetSystemMetrics` / `SetForegroundWindow` / `GetForegroundWindow`.

---

## Timing (unchanged)

| Step | Wait after |
|------|------------|
| Foreground settle (after SetForeground, each try) | **40 ms** |
| MOVE \| ABSOLUTE \| VIRTUALDESK | **60 ms** |
| LEFTDOWN | **30 ms** |
| LEFTUP | **50 ms** |

Three separate `SendInput` calls. Same flags as the existing clicker.

---

## Error handling

| Failure | Behavior |
|---------|----------|
| No HWND | Throw (unchanged, in `Click`) |
| Player already foreground | Return; no attach |
| `AttachThreadInput` false | Log `[click] attach failed lastError=`, continue steal attempt |
| First steal still not Player | Log `[click] foreground retry`, steal once more |
| Second steal still not Player | Log `[click] foreground unverified hwnd=`, still SendInput |
| `SendInput` returns 0 | Throw with last Win32 error (unchanged) |
| Idle tick / overlay write | Must not call `Click` (unchanged) |
| Attach succeeded | Detach in `finally` even if SetForeground throws |

---

## Logging (from `SendInputClicker`, not `AgentHost`)

Keep:

- `[click] foreground retry`
- `[click] foreground unverified hwnd=` + actual HWND

Add:

- `[click] attach failed lastError=` + Win32 error, only when attach returns false

Do not log a line on every successful steal. AgentHost `[click] <name>` stays intent-before-delivery.

---

## Idle ticks and overlay (unchanged, non-negotiable)

Steal + SendInput run **only** inside `IClicker.Click`. Idle ~250 ms ticks with an empty command list must not attach, must not `SetForegroundWindow`, must not move the cursor. Overlay writes must not call `IClicker`. Magenta crosshair is not a pass.

---

## Testing

### Unit (CI)

No new Core helper. Do **not** call live `AttachThreadInput` / `SendInput` / `SetForegroundWindow` in CI. Do **not** add an exe `ProjectReference` to the tests project.

Automated gates:

- Existing `SceneAutoClickTests.Never_auto_clicks_idle_scenes`
- Existing `OverlayDumpTests`
- Existing `VirtualDesktopAbsoluteTests`
- `dotnet build` of `BloxSwaps.BotAgent.csproj`
- Full `dotnet test BloxSwaps.BotAgent.sln`

### Live lab (human eyes — the real gate)

Pass only if all hold with Cursor still the window the human is typing in when the click fires (do not Alt-Tab to Roblox first; that hides the bug). Overlay PNG alone is a fail.

| Check | Pass |
|-------|------|
| Foreground | After a click, Player is foreground **or** MM2 still hovered/pressed (unverified log without GUI reaction is a fail) |
| Hover | MM2 control highlights during the 60 ms dwell |
| Lobby | After Server then Lobby, Modes shows Lobby selected |
| TradeRequest | Sidebar Accept dismisses; scene becomes TradeWindow; Nest gets `trade_started` |
| Idle | Between clicks, human mouse is not fought by the ~250 ms loop |
| Detach | After the click, Cursor typing still works (input queue not left attached) |
| Not proof | `[click]` lines and `live-overlay.png` |

---

## Files touched (implementation, not this spec)

- Modify: `apps/bot-agent/src/BloxSwaps.BotAgent/Input/SendInputClicker.cs` — `TrySetForeground` / `EnsureForeground` only; leave `Click` mapping and `TypeText` alone
- Modify: `apps/bot-agent/SPEC.md` — Hands step 1 documents attach → BringWindowToTop → SetForegroundWindow → verify; locked decision still says real OS cursor via SendInput

Do not modify: `AgentHost.cs`, `Abstractions.cs`, `VisionLoop.cs`, `OverlayDump.cs`, `VirtualDesktopAbsolute.cs`, `SceneAutoClick.cs`.

---

## Deferred (still)

- OCR latch for `lobbyMode=done` — previous spec, still a follow-up plan after hover/Lobby/Accept pass
- Isolation — second desktop / Sandboxie; does not replace this steal
- `AllowSetForegroundWindow` / Alt unlock / `HWND_TOPMOST`

---

## Explicit non-goals

- Replacing SendInput with `PostMessage`
- Re-implementing virtual-desktop mapping
- A second hardware cursor
- Panic hotkeys
- Leaving `AttachThreadInput(..., true)` without a matching detach
- Treating overlay PNG or `[click]` logs as a test pass
