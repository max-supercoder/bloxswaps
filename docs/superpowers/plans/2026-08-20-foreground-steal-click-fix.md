# Foreground Steal Click Fix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `SendInputClicker` put the Roblox Player HWND in the foreground (beating Cursor’s foreground lock) so the existing SendInput MOVE|ABSOLUTE|VIRTUALDESK then LEFTDOWN/UP sequence actually reaches MM2.

**Architecture:** Keep coordinate math and the three `SendInput` calls as they are. Replace only `TrySetForeground` with `AttachThreadInput` to the current foreground thread and the Player thread, `BringWindowToTop` + `SetForegroundWindow`, detach in `finally`. `IClicker`, `AgentHost`, `VisionLoop`, overlay, and idle ticks stay unchanged.

**Tech Stack:** C# / .NET 9, xunit 2.9, `BloxSwaps.BotAgent.Tests` TFM `net9.0` (Core only), `BloxSwaps.BotAgent` TFM `net9.0-windows10.0.19041.0` + `win-x64`, user32 `AttachThreadInput` / `GetWindowThreadProcessId` / `BringWindowToTop` / `IsIconic` / `ShowWindow` / `SetForegroundWindow`, kernel32 `GetCurrentThreadId`. No new NuGet packages.

## Global Constraints

Copied from `docs/superpowers/specs/2026-08-20-foreground-steal-click-fix-design.md`. Every task includes these:

- `IClicker` stays `void Click(NormalizedPoint point); void TypeText(string text);` — do not change `Abstractions.cs`.
- Do not modify `AgentHost.cs`, `VisionLoop.cs`, `OverlayDump.cs`, `VirtualDesktopAbsolute.cs`, `SceneAutoClick.cs`.
- Idle ~250 ms vision ticks with an empty command list must not call `Click`, must not `AttachThreadInput`, must not `SetForegroundWindow`, must not move the cursor. `OverlayDump.Write` must not call `IClicker`.
- Do not change `Click` mapping or the three `SendInput` calls. MOVE flags stay `MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE | MOUSEEVENTF_VIRTUALDESK`. Timing stays 40 / 60 / 30 / 50 ms.
- `TypeText` stays on `keybd_event`. Do not add `AllowSetForegroundWindow`, Alt `keybd_event`, `HWND_TOPMOST`, relative 1px jiggle, `PostMessage`/`SendMessage`, hotkeys, Sandboxie, or a second cursor.
- `ShowWindow` only when `IsIconic(hwnd)`, and only `SW_RESTORE` (`9`).
- Detach every successful `AttachThreadInput(..., true)` in `finally`, target thread first then foreground thread.
- After two failed steals, log `[click] foreground unverified hwnd=` and **still** run SendInput. Do not skip the click. Do not loop forever.
- Tests project must **not** reference the exe. Do **not** call live `AttachThreadInput` / `SendInput` / `SetForegroundWindow` in CI. No new Core helper.
- `apps/bot-agent/SPEC.md` often has unrelated unstaged drift. Restore it from HEAD before editing, then change **only** Hands step 1. Do not commit PrintWindow / layout / `player_joined` hunks.
- Conventional commits (`feat:`, `fix:`, `test:`, `docs:`). If Lefthook fails: `$env:LEFTHOOK='0'`.
- `dotnet` working directory: `c:\Users\AIT\Documents\GitHub\bloxswaps\apps\bot-agent`. Git working directory: `c:\Users\AIT\Documents\GitHub\bloxswaps`.
- Do **not** launch Roblox, Nest, or a second BotAgent. Live lab is the controller after this task is reviewed.

---

## File structure

| Path | Role |
|------|------|
| `apps/bot-agent/src/BloxSwaps.BotAgent/Input/SendInputClicker.cs` | **Modify.** `TrySetForeground` steal + new DllImports. Leave `Click`, `TypeText`, `SendMouse`, `EnsureForeground` control flow. |
| `apps/bot-agent/SPEC.md` | **Modify.** Hands step 1 only. |

Do not create or modify: `AgentHost.cs`, `Abstractions.cs`, `VisionLoop.cs`, `OverlayDump.cs`, `VirtualDesktopAbsolute.cs`, `SceneAutoClick.cs`, the tests csproj.

---

### Task 1: AttachThreadInput steal in TrySetForeground

**Files:**
- Modify: `apps/bot-agent/src/BloxSwaps.BotAgent/Input/SendInputClicker.cs`
- Modify: `apps/bot-agent/SPEC.md` (Hands step 1 only, after restoring HEAD)

**Interfaces:**
- Consumes: existing `Func<IntPtr> _hwnd`, existing `EnsureForeground` retry/unverified logs, existing `SendInput` path in `Click`.
- Produces: `TrySetForeground` returns `bool`. Logs `[click] attach failed lastError=` when attach returns false; keeps `[click] foreground retry` and `[click] foreground unverified hwnd=`.

There is **no** new unit test of `AttachThreadInput` — the tests TFM cannot reference the Windows exe, and CI must not steal focus. Automated gates: existing idle/overlay/mapping tests stay green, and the Windows exe builds.

- [ ] **Step 1: Restore SPEC.md from HEAD, then lock idle ticks and overlay**

`SPEC.md` in the working tree has unrelated unstaged edits. Discard them first so this commit cannot swallow them:

```powershell
git checkout -- apps/bot-agent/SPEC.md
```

Expected: `git diff -- apps/bot-agent/SPEC.md` is empty.

Then from `apps/bot-agent`:

```powershell
dotnet test BloxSwaps.BotAgent.sln --filter "FullyQualifiedName~SceneAutoClickTests.Never_auto_clicks_idle_scenes|FullyQualifiedName~OverlayDumpTests|FullyQualifiedName~VirtualDesktopAbsoluteTests"
```

Expected: PASS. Do not “fix” a failure here by calling the clicker from overlay or from idle Lobby.

- [ ] **Step 2: Replace TrySetForeground and add Win32 entry points**

Keep `EnsureForeground` exactly as it is (retry log, second try, unverified log, no early return after unverified).

Replace `TrySetForeground` with:

```csharp
    private static bool TrySetForeground(IntPtr hwnd)
    {
        if (GetForegroundWindow() == hwnd)
            return true;

        var fg = GetForegroundWindow();
        var self = GetCurrentThreadId();
        var fgThread = fg != IntPtr.Zero ? GetWindowThreadProcessId(fg, out _) : 0u;
        var targetThread = GetWindowThreadProcessId(hwnd, out _);

        var attachedFg = false;
        var attachedTarget = false;
        try
        {
            if (fgThread != 0 && fgThread != self)
            {
                attachedFg = AttachThreadInput(self, fgThread, true);
                if (!attachedFg)
                    Console.WriteLine("[click] attach failed lastError=" + Marshal.GetLastWin32Error());
            }

            if (targetThread != 0 && targetThread != self && targetThread != fgThread)
            {
                attachedTarget = AttachThreadInput(self, targetThread, true);
                if (!attachedTarget)
                    Console.WriteLine("[click] attach failed lastError=" + Marshal.GetLastWin32Error());
            }

            if (IsIconic(hwnd))
                ShowWindow(hwnd, SW_RESTORE);

            BringWindowToTop(hwnd);
            SetForegroundWindow(hwnd);
            Thread.Sleep(40);
            return GetForegroundWindow() == hwnd;
        }
        finally
        {
            if (attachedTarget)
                AttachThreadInput(self, targetThread, false);
            if (attachedFg)
                AttachThreadInput(self, fgThread, false);
        }
    }
```

After the existing `SM_CYVIRTUALSCREEN` constant, add:

```csharp
    private const int SW_RESTORE = 9;
```

After the existing `GetForegroundWindow` DllImport, add:

```csharp
    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);

    [DllImport("user32.dll")]
    private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

    [DllImport("kernel32.dll")]
    private static extern uint GetCurrentThreadId();

    [DllImport("user32.dll")]
    private static extern bool BringWindowToTop(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern bool IsIconic(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
```

Rules baked into this file (do not “simplify” them):

- Do not attach when `GetForegroundWindow() == hwnd`.
- Do not attach a thread id of `0` or a thread equal to `self`.
- Do not attach the target thread a second time if it equals `fgThread`.
- Detach only attachments that returned true. Target detach before foreground detach.
- `ShowWindow` only if `IsIconic`. Constant is `9`, not `SW_SHOW`.
- No `AllowSetForegroundWindow`. No Alt key. No `HWND_TOPMOST`. No `SetWindowPos`.
- Do not change `Click`, `TypeText`, `SendMouse`, or `EnsureForeground`.
- Failed attach still runs Bring/SetForeground/sleep/check, then still lets `Click` SendInput.

- [ ] **Step 3: Update SPEC.md Hands step 1 only**

In `apps/bot-agent/SPEC.md`, inside `## Hands (window interaction)`, replace **only** this line:

```markdown
1. `SetForegroundWindow` on the HWND, sleep 40 ms, verify `GetForegroundWindow`; on mismatch log `[click] foreground retry` and try once more; if still mismatched log `[click] foreground unverified` (actual HWND) and continue
```

with:

```markdown
1. If the Player is not already foreground: `AttachThreadInput` this thread to the current foreground thread and to the Player thread (skip a thread equal to self), `ShowWindow(SW_RESTORE)` only if `IsIconic`, `BringWindowToTop` + `SetForegroundWindow`, sleep 40 ms, verify `GetForegroundWindow`. Detach in `finally`. On mismatch log `[click] foreground retry` and try once more; if still mismatched log `[click] foreground unverified` (actual HWND) and continue. Failed attach logs `[click] attach failed lastError=` and still continues.
```

Do not change the locked-decision bullet that says clicks use the real OS cursor via SendInput. Do not change Eyes, login, or the `bot_action` table.

- [ ] **Step 4: Build the Windows exe and re-run tests**

```powershell
dotnet build src/BloxSwaps.BotAgent/BloxSwaps.BotAgent.csproj
dotnet test BloxSwaps.BotAgent.sln
```

Expected: Build succeeded. All tests PASS, including `VirtualDesktopAbsoluteTests`, `SceneAutoClickTests.Never_auto_clicks_idle_scenes`, and `OverlayDumpTests`.

Grep gate (steal APIs present; forbidden APIs absent):

```powershell
Select-String -Path src/BloxSwaps.BotAgent/Input/SendInputClicker.cs -Pattern "AttachThreadInput|BringWindowToTop|AllowSetForegroundWindow|HWND_TOPMOST|SetCursorPos|mouse_event"
```

Expected: matches for `AttachThreadInput` and `BringWindowToTop` only. No `AllowSetForegroundWindow`, `HWND_TOPMOST`, `SetCursorPos`, or `mouse_event`.

- [ ] **Step 5: Commit**

Stage **only** these two files:

```powershell
git add apps/bot-agent/src/BloxSwaps.BotAgent/Input/SendInputClicker.cs apps/bot-agent/SPEC.md
git commit -m "fix: steal Player foreground via AttachThreadInput before SendInput"
```

If Lefthook fails: `$env:LEFTHOOK='0'` then the same `git commit`.

Do not stage `.env`, debug PNGs, Nest/Prisma files, or other SPEC hunks. `git diff --cached --stat` must show exactly those two paths.

Do not launch Roblox or BotAgent.

---

## Deferred (do not implement in Task 1)

- Live lab hover / Lobby / Accept (controller after review; Cursor must be focused when the click fires)
- OCR latch for `lobbyMode=done`
- Isolation / Sandboxie / second cursor
- `AllowSetForegroundWindow`, Alt unlock, `HWND_TOPMOST`
- Re-implementing `VirtualDesktopAbsolute`
