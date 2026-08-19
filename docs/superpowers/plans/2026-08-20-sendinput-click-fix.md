# SendInput Click Delivery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make MM2 receive a real mouse move then a left click at the aimed HWND-client point by replacing `SetCursorPos` + `mouse_event` with `SendInput` MOVE|ABSOLUTE|VIRTUALDESK, a 60 ms dwell, LEFTDOWN, and LEFTUP — without moving the cursor on idle vision ticks.

**Architecture:** Coordinate math is a pure function in Core (`VirtualDesktopAbsolute`) so CI can lock the 0–65535 mapping without P/Invoke. The Windows exe (`SendInputClicker`) still owns HWND, foreground, `GetClientRect`/`ClientToScreen`, `GetSystemMetrics`, and three separate `SendInput` calls. `IClicker`, `ClickCommand`, `VisionLoop`, `TradeActionMapper`, `AgentHost`, and `OverlayDump` stay the same: a click runs only when a command exists.

**Tech Stack:** C# / .NET 9, xunit 2.9, `BloxSwaps.BotAgent.Tests` TFM `net9.0` (Core only), `BloxSwaps.BotAgent` TFM `net9.0-windows10.0.19041.0` + `win-x64`, user32 `SendInput` / `GetSystemMetrics` / `SetForegroundWindow`. No new NuGet packages.

## Global Constraints

Copied from `docs/superpowers/specs/2026-08-20-sendinput-click-fix-design.md` and `apps/bot-agent/SPEC.md`. Every task includes these:

- `IClicker` stays `void Click(NormalizedPoint point); void TypeText(string text);` — do not change `Abstractions.cs`.
- Do not modify `AgentHost.cs`. It already prints `[click]` before `Click` and calls `_clicker.Click` only inside `foreach (var click in tick.AutoClicks)` / `mapped.Clicks`.
- Idle ~250 ms vision ticks with an empty command list must not call `Click` or move the cursor. `OverlayDump.Write` must not call `IClicker`.
- Layout space is HWND **client** 0–1 (`GetClientRect` + `ClientToScreen`). Do not remap through the full monitor or the WGC bitmap that includes the title bar. Do not apply a second DPI scale (exe is PerMonitorV2 in `app.manifest`).
- MOVE flags must be `MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE | MOUSEEVENTF_VIRTUALDESK` (0x0001 | 0x8000 | 0x4000). Omitting `VIRTUALDESK` maps 0–65535 onto the primary monitor only.
- Three **separate** `SendInput` calls (one `INPUT` each). Do not pack MOVE+DOWN+UP in one array. Do not call `SetCursorPos` and `SendInput` MOVE together.
- Timing (locked): foreground settle **40 ms**; MOVE dwell **60 ms**; LEFTDOWN hold **30 ms**; after LEFTUP **50 ms** then return.
- `TypeText` stays on `keybd_event`. Do not add `AttachThreadInput`, `AllowSetForegroundWindow`, `ShowWindow`, relative 1px jiggle, `PostMessage`/`SendMessage`, hotkeys, Sandboxie, or a second cursor.
- Tests project must **not** reference the exe. Do **not** call live `SendInput` in CI.
- Conventional commits (`feat:`, `fix:`, `test:`, `docs:`). If Lefthook fails on this branch: `$env:LEFTHOOK='0'`.
- `dotnet` working directory: `c:\Users\AIT\Documents\GitHub\bloxswaps\apps\bot-agent`. Git working directory: `c:\Users\AIT\Documents\GitHub\bloxswaps`.

---

## File structure

| Path | Role |
|------|------|
| `apps/bot-agent/src/BloxSwaps.BotAgent.Core/VirtualDesktopAbsolute.cs` | **Create.** Pure screen-pixel → virtual-desktop 0–65535. No Win32. |
| `apps/bot-agent/tests/BloxSwaps.BotAgent.Tests/VirtualDesktopAbsoluteTests.cs` | **Create.** The only new CI tests. |
| `apps/bot-agent/src/BloxSwaps.BotAgent/Input/SendInputClicker.cs` | **Modify.** Foreground verify + helper + three `SendInput`s. Remove `SetCursorPos` / `mouse_event` from `Click`. |
| `apps/bot-agent/SPEC.md` | **Modify.** Locked product decision + Hands paragraph. |
| `apps/bot-agent/src/BloxSwaps.BotAgent.Core/SceneAutoClick.cs` | **Modify (comment only).** Idle-tick xmldoc still says `SetCursorPos`; point it at `SendInput` so the product rule stays accurate. |

Do not create or modify: `AgentHost.cs`, `Abstractions.cs` (`IClicker`), `VisionLoop.cs`, `OverlayDump.cs`, the tests csproj (no exe `ProjectReference`), isolation/sandbox code.

---

### Task 1: VirtualDesktopAbsolute (pure mapping)

**Files:**
- Create: `apps/bot-agent/src/BloxSwaps.BotAgent.Core/VirtualDesktopAbsolute.cs`
- Test: `apps/bot-agent/tests/BloxSwaps.BotAgent.Tests/VirtualDesktopAbsoluteTests.cs`

**Interfaces:**
- Consumes: nothing (no Win32, no `NormalizedPoint`).
- Produces: `BloxSwaps.BotAgent.Core.VirtualDesktopAbsolute` with `public const int Max = 65535;`, `public static int Axis(int screen, int origin, int size)`, `public static (int Dx, int Dy) FromScreen(int screenX, int screenY, int virtualOriginX, int virtualOriginY, int virtualWidth, int virtualHeight)`. Task 2's clicker calls `FromScreen` with `GetSystemMetrics(76/77/78/79)` at click time.

- [ ] **Step 1: Write the failing tests**

Create `apps/bot-agent/tests/BloxSwaps.BotAgent.Tests/VirtualDesktopAbsoluteTests.cs`:

```csharp
using BloxSwaps.BotAgent.Core;

namespace BloxSwaps.BotAgent.Tests;

public class VirtualDesktopAbsoluteTests
{
    [Fact]
    public void Max_is_sendinput_absolute_range()
    {
        Assert.Equal(65535, VirtualDesktopAbsolute.Max);
    }

    [Fact]
    public void Primary_1920x1080_corners_and_center()
    {
        Assert.Equal((0, 0), VirtualDesktopAbsolute.FromScreen(0, 0, 0, 0, 1920, 1080));
        Assert.Equal((65535, 65535), VirtualDesktopAbsolute.FromScreen(1919, 1079, 0, 0, 1920, 1080));
        Assert.Equal((32784, 32797), VirtualDesktopAbsolute.FromScreen(960, 540, 0, 0, 1920, 1080));
    }

    [Fact]
    public void Axis_matches_integer_division_of_the_win32_formula()
    {
        Assert.Equal(32784, VirtualDesktopAbsolute.Axis(960, 0, 1920));
        Assert.Equal(32797, VirtualDesktopAbsolute.Axis(540, 0, 1080));
        Assert.Equal(65535, VirtualDesktopAbsolute.Axis(1919, 0, 1920));
    }

    [Fact]
    public void Monitor_left_of_primary_uses_negative_origin()
    {
        Assert.Equal(0, VirtualDesktopAbsolute.Axis(-1920, -1920, 3840));
        Assert.Equal(65535, VirtualDesktopAbsolute.Axis(1919, -1920, 3840));
        Assert.Equal(0, VirtualDesktopAbsolute.FromScreen(-1920, 100, -1920, 0, 3840, 1080).Dx);
        Assert.Equal(65535, VirtualDesktopAbsolute.FromScreen(1919, 100, -1920, 0, 3840, 1080).Dx);
    }

    [Fact]
    public void Degenerate_size_is_zero()
    {
        Assert.Equal(0, VirtualDesktopAbsolute.Axis(100, 0, 1));
        Assert.Equal(0, VirtualDesktopAbsolute.Axis(100, 0, 0));
        Assert.Equal(0, VirtualDesktopAbsolute.Axis(100, 0, -4));
        Assert.Equal((0, 0), VirtualDesktopAbsolute.FromScreen(50, 50, 0, 0, 1, 1));
    }

    [Fact]
    public void Values_outside_the_virtual_desktop_are_clamped()
    {
        Assert.Equal(0, VirtualDesktopAbsolute.Axis(-50, 0, 1920));
        Assert.Equal(65535, VirtualDesktopAbsolute.Axis(2000, 0, 1920));
        Assert.Equal(0, VirtualDesktopAbsolute.Axis(-2000, -1920, 3840));
        Assert.Equal(65535, VirtualDesktopAbsolute.Axis(5000, -1920, 3840));
    }
}
```

- [ ] **Step 2: Run tests to verify they fail**

Run:

```powershell
dotnet test BloxSwaps.BotAgent.sln --filter FullyQualifiedName~VirtualDesktopAbsoluteTests
```

Expected: FAIL. Compiler error `CS0103` / `CS0246` — `VirtualDesktopAbsolute` does not exist (tests project already references Core; do not add an exe reference to “fix” this).

- [ ] **Step 3: Write the minimal helper**

Create `apps/bot-agent/src/BloxSwaps.BotAgent.Core/VirtualDesktopAbsolute.cs`:

```csharp
namespace BloxSwaps.BotAgent.Core;

/// <summary>
/// Screen pixels → SendInput absolute coords (0–65535 of the virtual desktop).
/// Win32: dx = (screenX - SM_XVIRTUALSCREEN) * 65535 / (SM_CXVIRTUALSCREEN - 1).
/// </summary>
public static class VirtualDesktopAbsolute
{
    public const int Max = 65535;

    public static (int Dx, int Dy) FromScreen(
        int screenX,
        int screenY,
        int virtualOriginX,
        int virtualOriginY,
        int virtualWidth,
        int virtualHeight) =>
        (Axis(screenX, virtualOriginX, virtualWidth), Axis(screenY, virtualOriginY, virtualHeight));

    public static int Axis(int screen, int origin, int size)
    {
        if (size <= 1)
            return 0;
        var value = (int)(((long)screen - origin) * Max / (size - 1));
        if (value < 0)
            return 0;
        if (value > Max)
            return Max;
        return value;
    }
}
```

Integer division truncates toward zero. Negative `(screen - origin)` becomes a negative `value` and clamps to 0. Do not use `Math.Clamp` on the pre-divide value in a way that changes the spec formula. Do not use `double`.

- [ ] **Step 4: Run tests to verify they pass**

Run:

```powershell
dotnet test BloxSwaps.BotAgent.sln --filter FullyQualifiedName~VirtualDesktopAbsoluteTests
```

Expected: PASS (6 tests). `Primary_1920x1080_corners_and_center` center must be `(32784, 32797)` — `960 * 65535 / 1919 = 32784`, `540 * 65535 / 1079 = 32797`. If you get `(32767, 32767)` you used `/ size` instead of `/ (size - 1)` or a float round.

Then run the full Core suite so nothing else broke:

```powershell
dotnet test BloxSwaps.BotAgent.sln
```

Expected: all PASS.

- [ ] **Step 5: Commit**

```powershell
git add apps/bot-agent/src/BloxSwaps.BotAgent.Core/VirtualDesktopAbsolute.cs apps/bot-agent/tests/BloxSwaps.BotAgent.Tests/VirtualDesktopAbsoluteTests.cs
git commit -m "feat: map screen pixels to virtual-desktop SendInput coords"
```

If Lefthook fails: `$env:LEFTHOOK='0'` then the same `git commit`.

---

### Task 2: SendInputClicker sequence + SPEC Hands

**Files:**
- Modify: `apps/bot-agent/src/BloxSwaps.BotAgent/Input/SendInputClicker.cs` (replace `Click` and Win32 mouse APIs; keep `TypeText`)
- Modify: `apps/bot-agent/SPEC.md` (locked product decision at the “Clicks use the real OS cursor” bullet; Hands section)
- Modify: `apps/bot-agent/src/BloxSwaps.BotAgent.Core/SceneAutoClick.cs` (xmldoc only, lines 6–9)

**Interfaces:**
- Consumes: `VirtualDesktopAbsolute.FromScreen` from Task 1; existing `Func<IntPtr> _hwnd`; existing `NormalizedPoint`; user32 `SetForegroundWindow`, `GetForegroundWindow`, `GetClientRect`, `ClientToScreen`, `GetSystemMetrics`, `SendInput`.
- Produces: `SendInputClicker.Click` still `void Click(NormalizedPoint point)`. Callers unchanged. Logs (from this class, not AgentHost): `[click] foreground retry` and `[click] foreground unverified hwnd=` + actual foreground HWND.

There is **no** new unit test of `SendInput` — the tests TFM cannot reference the Windows exe, and CI must not inject input. Automated gates for this task: existing idle/overlay tests stay green, and the Windows exe builds.

- [ ] **Step 1: Lock idle ticks and overlay (tests that already exist)**

Run:

```powershell
dotnet test BloxSwaps.BotAgent.sln --filter "FullyQualifiedName~SceneAutoClickTests.Never_auto_clicks_idle_scenes|FullyQualifiedName~OverlayDumpTests"
```

Expected: PASS. `Never_auto_clicks_idle_scenes` is why Lobby/TradeWindow/Inventory/Loading/Unknown do not emit auto-clicks on a quiet tick. `OverlayDumpTests` prove `OverlayDump.Write` paints PNG only (no `IClicker` parameter). Do not “fix” a failure here by calling the clicker from overlay or from idle Lobby. AgentHost is not in this filter and must stay untouched: it already calls `_clicker.Click` only when `tick.AutoClicks` / `mapped.Clicks` is non-empty.

- [ ] **Step 2: Replace Click with verified foreground + three SendInputs**

Replace the entire contents of `apps/bot-agent/src/BloxSwaps.BotAgent/Input/SendInputClicker.cs` with:

```csharp
using System.Runtime.InteropServices;
using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Input;

internal sealed class SendInputClicker : IClicker
{
    public SendInputClicker(Func<IntPtr> hwnd)
    {
        _hwnd = hwnd;
    }

    private readonly Func<IntPtr> _hwnd;

    /// <summary>
    /// Only click path: foreground the HWND, SendInput MOVE|ABSOLUTE|VIRTUALDESK, then LEFTDOWN/UP.
    /// PostMessage background clicks are out of scope (Roblox ignores them).
    /// Idle vision ticks must not call this.
    /// </summary>
    public void Click(NormalizedPoint point)
    {
        var hwnd = _hwnd();
        if (hwnd == IntPtr.Zero)
            throw new InvalidOperationException("No HWND to click.");

        EnsureForeground(hwnd);

        GetClientRect(hwnd, out var client);
        var x = client.Left + (int)Math.Round(point.X * Math.Max(1, client.Right - client.Left));
        var y = client.Top + (int)Math.Round(point.Y * Math.Max(1, client.Bottom - client.Top));
        var pt = new POINT { X = x, Y = y };
        ClientToScreen(hwnd, ref pt);

        var abs = VirtualDesktopAbsolute.FromScreen(
            pt.X,
            pt.Y,
            GetSystemMetrics(SM_XVIRTUALSCREEN),
            GetSystemMetrics(SM_YVIRTUALSCREEN),
            GetSystemMetrics(SM_CXVIRTUALSCREEN),
            GetSystemMetrics(SM_CYVIRTUALSCREEN));

        SendMouse(abs.Dx, abs.Dy, MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE | MOUSEEVENTF_VIRTUALDESK);
        Thread.Sleep(60);
        SendMouse(0, 0, MOUSEEVENTF_LEFTDOWN);
        Thread.Sleep(30);
        SendMouse(0, 0, MOUSEEVENTF_LEFTUP);
        Thread.Sleep(50);
    }

    public void TypeText(string text)
    {
        const byte vkControl = 0x11;
        const byte vkA = 0x41;
        const byte vkBack = 0x08;
        keybd_event(vkControl, 0, 0, UIntPtr.Zero);
        keybd_event(vkA, 0, 0, UIntPtr.Zero);
        keybd_event(vkA, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
        keybd_event(vkControl, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
        Thread.Sleep(20);
        keybd_event(vkBack, 0, 0, UIntPtr.Zero);
        keybd_event(vkBack, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
        Thread.Sleep(30);

        foreach (var ch in text)
        {
            var scan = VkKeyScan(ch);
            var vk = (byte)(scan & 0xFF);
            var shift = (scan & 0x100) != 0;
            if (shift)
                keybd_event(0x10, 0, 0, UIntPtr.Zero);
            keybd_event(vk, 0, 0, UIntPtr.Zero);
            keybd_event(vk, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
            if (shift)
                keybd_event(0x10, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
            Thread.Sleep(20);
        }
    }

    private static void EnsureForeground(IntPtr hwnd)
    {
        if (TrySetForeground(hwnd))
            return;
        Console.WriteLine("[click] foreground retry");
        if (TrySetForeground(hwnd))
            return;
        Console.WriteLine("[click] foreground unverified hwnd=" + GetForegroundWindow());
    }

    private static bool TrySetForeground(IntPtr hwnd)
    {
        SetForegroundWindow(hwnd);
        Thread.Sleep(40);
        return GetForegroundWindow() == hwnd;
    }

    private static void SendMouse(int dx, int dy, uint flags)
    {
        var input = new INPUT
        {
            type = INPUT_MOUSE,
            mi = new MOUSEINPUT
            {
                dx = dx,
                dy = dy,
                mouseData = 0,
                dwFlags = flags,
                time = 0,
                dwExtraInfo = UIntPtr.Zero,
            },
        };
        var sent = SendInput(1, [input], Marshal.SizeOf<INPUT>());
        if (sent == 0)
            throw new InvalidOperationException("SendInput failed: " + Marshal.GetLastWin32Error());
    }

    private const uint INPUT_MOUSE = 0;
    private const uint MOUSEEVENTF_MOVE = 0x0001;
    private const uint MOUSEEVENTF_LEFTDOWN = 0x0002;
    private const uint MOUSEEVENTF_LEFTUP = 0x0004;
    private const uint MOUSEEVENTF_VIRTUALDESK = 0x4000;
    private const uint MOUSEEVENTF_ABSOLUTE = 0x8000;
    private const uint KEYEVENTF_KEYUP = 0x0002;
    private const int SM_XVIRTUALSCREEN = 76;
    private const int SM_YVIRTUALSCREEN = 77;
    private const int SM_CXVIRTUALSCREEN = 78;
    private const int SM_CYVIRTUALSCREEN = 79;

    [DllImport("user32.dll", SetLastError = true)]
    private static extern uint SendInput(uint nInputs, INPUT[] pInputs, int cbSize);

    [DllImport("user32.dll")]
    private static extern int GetSystemMetrics(int nIndex);

    [DllImport("user32.dll")]
    private static extern bool SetForegroundWindow(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll")]
    private static extern bool GetClientRect(IntPtr hWnd, out RECT lpRect);

    [DllImport("user32.dll")]
    private static extern bool ClientToScreen(IntPtr hWnd, ref POINT lpPoint);

    [DllImport("user32.dll")]
    private static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern short VkKeyScan(char ch);

    [StructLayout(LayoutKind.Sequential)]
    private struct INPUT
    {
        public uint type;
        public MOUSEINPUT mi;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct MOUSEINPUT
    {
        public int dx;
        public int dy;
        public uint mouseData;
        public uint dwFlags;
        public uint time;
        public UIntPtr dwExtraInfo;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct RECT
    {
        public int Left;
        public int Top;
        public int Right;
        public int Bottom;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct POINT
    {
        public int X;
        public int Y;
    }
}
```

Rules baked into this file (do not “simplify” them):

- After a second foreground mismatch, **still** run the SendInput sequence. Do not return early. Do not loop forever.
- LEFTDOWN/LEFTUP flags are button-only (`0x0002` / `0x0004`). Do not add MOVE/ABSOLUTE on those two calls. `dx`/`dy` are 0; the pointer is already at the target from the first event.
- `SendInput` `nInputs` is always 1. `time` and `dwExtraInfo` and `mouseData` are 0.
- Delete `SetCursorPos` and `mouse_event` DllImports. They must not remain in this file.
- If live `SendInput` returns 0 with Win32 error 87 (`ERROR_INVALID_PARAMETER`), `cbSize`/`INPUT` layout is wrong for win-x64 — `Marshal.SizeOf<INPUT>()` should be 40. Do not switch back to `SetCursorPos` to work around that.

- [ ] **Step 3: Point the idle-tick comment at SendInput**

In `apps/bot-agent/src/BloxSwaps.BotAgent.Core/SceneAutoClick.cs`, replace the class xmldoc:

```csharp
/// <summary>
/// Scene auto-clicks use the real OS cursor (SendInput). Fire once per visit so idle ticks
/// do not steal the cursor. TradeRequest retries every 2s while the request is still up.
/// Unattended: one bot per PC.
/// </summary>
```

Do not change any `SceneAutoClick` method.

- [ ] **Step 4: Update SPEC.md product contract**

In `apps/bot-agent/SPEC.md`, replace the locked-decision bullet that currently says `SetForegroundWindow` + `SetCursorPos` + `mouse_event` with:

```markdown
- **Clicks use the real OS cursor** (`SetForegroundWindow` + `SendInput` MOVE|ABSOLUTE|VIRTUALDESK, then LEFTDOWN/UP). On a local lab the human and the bot share that mouse. The Player window MUST be able to receive foreground input during a trade.
```

Replace the entire `## Hands (window interaction)` block that currently lists `SetCursorPos` + `mouse_event` (keep the Nest `bot_action` table that follows) with:

```markdown
## Hands (window interaction)

`SendInputClicker`:

1. `SetForegroundWindow` on the HWND, sleep 40 ms, verify `GetForegroundWindow`; on mismatch log `[click] foreground retry` and try once more; if still mismatched log `[click] foreground unverified` (actual HWND) and continue
2. Map a normalized point (0–1) through the client rect → screen pixels (`GetClientRect` + `ClientToScreen`). No extra DPI scale.
3. Map screen pixels → virtual-desktop 0–65535 (`VirtualDesktopAbsolute` + `GetSystemMetrics(SM_*VIRTUALSCREEN)`).
4. Three separate `SendInput` calls: MOVE|ABSOLUTE|VIRTUALDESK, dwell 60 ms, LEFTDOWN 30 ms, LEFTUP, then 50 ms before return.

This is the **real OS cursor**, not a Roblox remote. `SendInput` MUST run only when this tick actually has a click (vision auto-click or a Nest `bot_action` burst). Empty vision ticks must leave the mouse alone so a human can still move it between the ~250ms ticks. Overlay writes (`live-overlay.png`) MUST NOT call the clicker. Magenta crosshair and `[click]` log lines are intent, not proof the GUI received the click.

No memory write, no Lua, no executor.
```

Do not change the `bot_action` table under Hands. Do not change Eyes, login, or lobby-mode latch wording in this task.

- [ ] **Step 5: Build the Windows exe and re-run tests**

Run:

```powershell
dotnet build src/BloxSwaps.BotAgent/BloxSwaps.BotAgent.csproj
dotnet test BloxSwaps.BotAgent.sln
```

Expected: Build succeeded. All tests PASS, including `VirtualDesktopAbsoluteTests`, `SceneAutoClickTests.Never_auto_clicks_idle_scenes`, and `OverlayDumpTests`.

Grep gate (no leftover mouse teleport APIs in the clicker):

```powershell
Select-String -Path src/BloxSwaps.BotAgent/Input/SendInputClicker.cs -Pattern "SetCursorPos|mouse_event"
```

Expected: no matches.

- [ ] **Step 6: Commit**

```powershell
git add apps/bot-agent/src/BloxSwaps.BotAgent/Input/SendInputClicker.cs apps/bot-agent/SPEC.md apps/bot-agent/src/BloxSwaps.BotAgent.Core/SceneAutoClick.cs
git commit -m "fix: deliver MM2 clicks via SendInput MOVE then LEFTDOWN/UP"
```

If Lefthook fails: `$env:LEFTHOOK='0'` then the same `git commit`.

- [ ] **Step 7: Live lab sign-off (human eyes, not CI)**

Run the Windows agent against a real Roblox Player on this desktop. Overlay PNG alone is a **fail**. Pass only if all of these hold:

| Check | Pass |
|-------|------|
| Hover | MM2 control highlights during the 60 ms dwell (green pill / mode row) |
| Lobby | After Server then Lobby, Modes shows Lobby selected (not stuck on Classic) |
| TradeRequest | Sidebar Accept dismisses the request; scene becomes TradeWindow; Nest gets `trade_started` |
| Idle | Between clicks, moving the human mouse is not fought by the ~250 ms loop |
| Not proof | `[click]` lines and `debug/frames/live-overlay.png` magenta crosshair |

Foreground logs you may see: `[click] foreground retry` then success, or `[click] foreground unverified hwnd=...` followed by a click that still lands if Roblox already had focus. `SendInput failed: N` is a hard fail — do not ignore it.

Do not commit lab screenshots unless a human asks.

---

## Deferred (do not implement in Task 1 or Task 2)

These are specified and rejected for the first two commits. Start a new plan after live lab hover/Lobby/Accept pass.

### OCR latch for `lobbyMode=done`

Today `MaybeSelectLobbyMode` sets `State.LobbyModeSelected = true` on the tick that queues `lobby_mode`. Heartbeat `lobbyMode=done` is that flag, so a missed click still looks done and never retries. Locked follow-up (new fields on `BotSessionState`: `LobbyModeAttempts`, `LobbyModesPanelSeen`; do not reuse `LastAutoClickName`):

1. When `ModesPanelVisible(modesOcr)` is true, set `LobbyModesPanelSeen = true`.
2. Queue `lobby_mode` **without** setting `LobbyModeSelected`. Increment `LobbyModeAttempts`.
3. On a later Lobby tick, set `LobbyModeSelected = true` only when `LobbyModeAttempts > 0`, `LobbyModesPanelSeen` is true, and `ModesPanelVisible` is **false** (panel was open, then dismissed).
4. If the panel is still visible 2000 ms after the last `lobby_mode` click, issue another `lobby_mode` (OCR → template → layout). Cap at `MaxLobbyModeAttempts = 3`. After the cap, leave `LobbyModeSelected` false (`pending`).
5. If the Modes panel was never seen (blind click after max Server attempts), do **not** latch on “panel closed.”
6. Returning to Lobby after a trade still MUST NOT restart Server → Lobby once latched. Unlatched pending may still finish the sequence.

Files when that plan is written: `Abstractions.cs`, `VisionLoop.cs` (`MaybeSelectLobbyMode`), `SceneAutoClick.cs` (`LobbyModeStartup`, `MaxLobbyModeAttempts = 3`), `SceneAutoClickTests.cs`, `VisionDebugTests.cs`, `SPEC.md` lobby-mode sentence. Those tests currently assert `LobbyModeSelected` on the click tick; that tick stays `false`.

### Isolation

Sandboxie, a second Windows session, and a per-window cursor are not this fix. Windows has one cursor per input desktop; `SendInput` always moves that cursor. Isolation can later give a second Player or a second session; it does not replace MOVE+DOWN/UP.

### Explicit non-goals (still)

- `PostMessage` / `SendMessage` / Control-ID clicks
- Replacing button clicks with hotkeys or a panic key
- Changing `TypeText` / search typing
- N windows per host, Sandboxie launch, HWND filtering by box
- Treating overlay PNG or `[click]` logs as a test pass
- Relative mouse jiggle, `AttachThreadInput`, restoring a minimized window
