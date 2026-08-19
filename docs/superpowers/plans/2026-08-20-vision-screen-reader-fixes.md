# Vision Screen-Reader Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the six highest-impact defects in the `apps/bot-agent` vision ("screen reader") system: empty-slot false negatives, `trade_updated` spam, temp-file OCR I/O, capture thread race, unverified lobby-mode startup, and dead-code/duplicate-OCR cleanup.

**Architecture:** All changes are inside the existing pipeline (capture → crop → OCR → classify → aim → click). No new projects, no new dependencies, no protocol changes. Each task is independently shippable and keeps `dotnet test BloxSwaps.BotAgent.sln` green.

**Tech Stack:** C# / .NET 9, xunit 2.9, Windows.Media.Ocr (WinRT), Vortice Direct3D11, SixLabors.ImageSharp.

## Global Constraints

These come from `apps/bot-agent/SPEC.md` and apply to every task:

- OCR is `Windows.Media.Ocr` only — never add Tesseract / Paddle / cloud OCR.
- Capture is Windows.Graphics.Capture only — never add `PrintWindow`; WGC failure must halt with `Capture Failed`.
- Never OCR the full 1280×720 client for username / slot names / confirm — always crop the `ui-layout.json` rect first.
- OCR matching is fuzzy (~80%), never exact string equality on labels.
- Accept ready vs cooldown is decided by COLOR (green vs gray), not OCR text.
- Idle vision ticks must not move the cursor (`SetCursorPos` only when the tick actually clicks).
- Named `trade_updated` requires icon hash AND fuzzy OCR name to agree.
- Never log the cookie or auth ticket.
- Conventional commits (`fix:`, `refactor:`, `test:`); repo hooks run commitlint.
- Run tests from `apps/bot-agent`: `dotnet test BloxSwaps.BotAgent.sln`.

Working directory for all commands: `c:\Users\AIT\Documents\GitHub\bloxswaps\apps\bot-agent` unless stated otherwise.

---

### Task 1: Empty-slot false-negative fix (safety)

A dark item icon on the dark slot background can average below luma 28, be classified "empty", get silently dropped from the item list, and the trade still reaches `AllAgreed` — so `trade_accept_requested` can fire for a trade whose real contents differ from what was reported. Fix: an empty slot must be *flat* (low luma standard deviation), not merely dark or blown-out. A dark icon still has edges/highlights, which raises the standard deviation.

**Files:**
- Modify: `src/BloxSwaps.BotAgent.Core/Vision/SlotMatcher.cs:239-244`
- Test: `tests/BloxSwaps.BotAgent.Tests/SlotMatcherTests.cs`

**Interfaces:**
- Consumes: `RgbImage` (`Width`, `Height`, `Bgra` BGRA byte buffer).
- Produces: `SlotMatcher.IsEmptySlot(RgbImage)` — same signature, stricter semantics. Task 2's dedup logic relies on empty slots staying `Empty = true, Agreed = true`.

- [ ] **Step 1: Write the failing test**

Append to `tests/BloxSwaps.BotAgent.Tests/SlotMatcherTests.cs` (inside the existing `SlotMatcherTests` class):

```csharp
[Fact]
public void Flat_dark_and_flat_bright_slots_are_empty()
{
    Assert.True(SlotMatcher.IsEmptySlot(RgbImage.Solid(64, 64, 12, 12, 12)));
    Assert.True(SlotMatcher.IsEmptySlot(RgbImage.Solid(64, 64, 240, 240, 240)));
}

[Fact]
public void Dark_icon_on_dark_slot_is_not_empty()
{
    // Mean luma stays under 28 but the icon adds structure (stddev >> flat).
    var crop = RgbImage.Solid(64, 64, 12, 12, 12);
    crop.FillRect(8, 8, 12, 12, 130, 130, 130);
    Assert.False(SlotMatcher.IsEmptySlot(crop));
}
```

- [ ] **Step 2: Run tests to verify the new one fails**

Run: `dotnet test BloxSwaps.BotAgent.sln --filter FullyQualifiedName~SlotMatcherTests`
Expected: `Dark_icon_on_dark_slot_is_not_empty` FAILS (mean luma ≈ 16 < 28, current code says empty). `Flat_dark_and_flat_bright_slots_are_empty` passes already.

- [ ] **Step 3: Implement flatness check**

In `src/BloxSwaps.BotAgent.Core/Vision/SlotMatcher.cs`, replace the current `IsEmptySlot` (lines 239-244):

```csharp
/// <summary>
/// Empty MM2 slot = a flat near-black (or blown-out) panel. A dark item icon still has
/// edges/highlights, so extreme average luma alone is not enough — require flatness too,
/// otherwise a dark icon is silently dropped and a wrong trade can reach AllAgreed.
/// </summary>
public static bool IsEmptySlot(RgbImage crop)
{
    var (mean, stdDev) = LumaStats(crop);
    return (mean < 28 || mean > 235) && stdDev < 14;
}

private static (double Mean, double StdDev) LumaStats(RgbImage crop)
{
    var pixels = crop.Width * crop.Height;
    double sum = 0, sumSq = 0;
    for (var i = 0; i < pixels; i++)
    {
        var o = i * 4;
        double luma = (crop.Bgra[o + 2] * 3 + crop.Bgra[o + 1] * 6 + crop.Bgra[o]) / 10.0;
        sum += luma;
        sumSq += luma * luma;
    }

    var mean = sum / pixels;
    var variance = Math.Max(0, sumSq / pixels - mean * mean);
    return (mean, Math.Sqrt(variance));
}
```

- [ ] **Step 4: Run the full suite**

Run: `dotnet test BloxSwaps.BotAgent.sln`
Expected: all PASS. If any existing test constructed a "structured but dark" crop and expected empty, that test's expectation was the bug — inspect before changing it, then align it with the new semantics.

- [ ] **Step 5: Commit**

```bash
git add src/BloxSwaps.BotAgent.Core/Vision/SlotMatcher.cs tests/BloxSwaps.BotAgent.Tests/SlotMatcherTests.cs
git commit -m "fix: require flat luma before classifying trade slot as empty"
```

---

### Task 2: Deduplicate `trade_updated` (protocol correctness)

`VisionLoop.HandleTradeWindowAsync` emits `trade_updated` on every tick while slots agree — an identical message ~4×/second, including for fully-empty trades. Fix: emit only when the item lists actually changed since the last emit. First tick of an empty trade emits nothing (no change from the `[]` baseline); items appearing, changing, or being removed all emit exactly once.

**Files:**
- Modify: `src/BloxSwaps.BotAgent.Core/VisionLoop.cs:348-361` (plus one private helper)
- Test: `tests/BloxSwaps.BotAgent.Tests/TradeUpdatedDedupTests.cs` (create)

**Interfaces:**
- Consumes: `SlotMatchResult.UserItems` / `.BotItems` (`IReadOnlyList<TradeItemDto>` with `Name`, `Quantity`, `Category`), `BotSessionState.LastUserItems` / `.LastBotItems`, `SceneClassifier.StampMarker(RgbImage, SceneKind)` test helper, `PerceptualHash.Compute(RgbImage)`.
- Produces: no signature changes; behavior contract "at most one `trade_updated` per item-set change" that Nest relies on.

- [ ] **Step 1: Write the failing test**

Create `tests/BloxSwaps.BotAgent.Tests/TradeUpdatedDedupTests.cs`:

```csharp
using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Tests;

public class TradeUpdatedDedupTests
{
    [Fact]
    public async Task Unchanged_slots_emit_trade_updated_once()
    {
        var layout = new UiLayout();
        var frame = FrameWithUserSlotIcon(layout, out var slotCrop);
        var catalog = new[]
        {
            new HashedCatalogItem
            {
                InGameName = "Shadow",
                DisplayName = "Shadow",
                Type = "Weapons",
                Hash = PerceptualHash.Compute(slotCrop),
            },
        };
        var loop = new VisionLoop("1", layout, catalog, Path.GetTempPath(), new NameBandOcr(), new NoUserIds());
        loop.State.TradeStartedSent = true;
        loop.State.UserId = "5";
        loop.State.Username = "x";

        var first = await loop.TickAsync(frame);
        Assert.Single(first.OutboundJson, j => j.Contains("trade_updated", StringComparison.Ordinal));

        var second = await loop.TickAsync(frame);
        Assert.DoesNotContain(second.OutboundJson, j => j.Contains("trade_updated", StringComparison.Ordinal));
    }

    [Fact]
    public async Task Emptied_trade_emits_trade_updated_again()
    {
        var layout = new UiLayout();
        var filled = FrameWithUserSlotIcon(layout, out var slotCrop);
        var catalog = new[]
        {
            new HashedCatalogItem
            {
                InGameName = "Shadow",
                DisplayName = "Shadow",
                Type = "Weapons",
                Hash = PerceptualHash.Compute(slotCrop),
            },
        };
        var loop = new VisionLoop("1", layout, catalog, Path.GetTempPath(), new NameBandOcr(), new NoUserIds());
        loop.State.TradeStartedSent = true;
        loop.State.UserId = "5";
        loop.State.Username = "x";

        await loop.TickAsync(filled);

        var empty = SceneClassifier.StampMarker(
            RgbImage.Solid(PlayerClientSize.Width, PlayerClientSize.Height, 18, 18, 18),
            SceneKind.TradeWindow);
        var tick = await loop.TickAsync(empty);
        Assert.Single(tick.OutboundJson, j => j.Contains("trade_updated", StringComparison.Ordinal));
    }

    [Fact]
    public async Task Empty_trade_never_emits_trade_updated()
    {
        var layout = new UiLayout();
        var loop = new VisionLoop("1", layout, [], Path.GetTempPath(), new NameBandOcr(), new NoUserIds());
        loop.State.TradeStartedSent = true;
        loop.State.UserId = "5";
        loop.State.Username = "x";

        var empty = SceneClassifier.StampMarker(
            RgbImage.Solid(PlayerClientSize.Width, PlayerClientSize.Height, 18, 18, 18),
            SceneKind.TradeWindow);
        var first = await loop.TickAsync(empty);
        var second = await loop.TickAsync(empty);
        Assert.DoesNotContain(first.OutboundJson, j => j.Contains("trade_updated", StringComparison.Ordinal));
        Assert.DoesNotContain(second.OutboundJson, j => j.Contains("trade_updated", StringComparison.Ordinal));
    }

    /// <summary>720p frame, TradeWindow marker, a bright textured icon filling user slot 0.</summary>
    private static RgbImage FrameWithUserSlotIcon(UiLayout layout, out RgbImage slotCrop)
    {
        var frame = RgbImage.Solid(PlayerClientSize.Width, PlayerClientSize.Height, 18, 18, 18);
        var rect = layout.UserSlots[0];
        var x = (int)Math.Round(rect.X * frame.Width);
        var y = (int)Math.Round(rect.Y * frame.Height);
        var w = Math.Max(8, (int)Math.Round(rect.W * frame.Width));
        var h = Math.Max(8, (int)Math.Round(rect.H * frame.Height));
        frame.FillRect(x, y, w, h, 60, 170, 90);
        frame.FillRect(x + w / 4, y + h / 4, w / 2, h / 2, 220, 220, 60);
        var stamped = SceneClassifier.StampMarker(frame, SceneKind.TradeWindow);
        slotCrop = SlotMatcher.CropNormalized(stamped, rect);
        return stamped;
    }

    /// <summary>Returns the item name for small name-band crops, empty for everything else.</summary>
    private sealed class NameBandOcr : IOcrReader
    {
        public string Recognize(RgbImage image) => image.Height < 40 ? "Shadow" : "";
    }

    private sealed class NoUserIds : IUserIdResolver
    {
        public Task<string?> ResolveUserIdAsync(string username, CancellationToken cancellationToken = default) =>
            Task.FromResult<string?>(null);
    }
}
```

Note: `StampMarker` must be applied *before* computing `slotCrop` only if the marker bar overlaps the slot rect — it does not (marker is a top strip, slots are mid-frame), but computing the crop from the stamped frame like above is the safe order regardless. If `layout.UserSlots[0]` turns out to overlap the marker strip in the default `UiLayout`, move the icon to `UserSlots[1]` in the test.

- [ ] **Step 2: Run tests to verify they fail**

Run: `dotnet test BloxSwaps.BotAgent.sln --filter FullyQualifiedName~TradeUpdatedDedupTests`
Expected: `Unchanged_slots_emit_trade_updated_once` FAILS (second tick also emits) and `Empty_trade_never_emits_trade_updated` FAILS (empty trade emits every tick). `Emptied_trade_emits_trade_updated_again` passes by accident today — keep it as a regression net.

- [ ] **Step 3: Implement change-detection**

In `src/BloxSwaps.BotAgent.Core/VisionLoop.cs`, replace the first inner block of `if (match.AllAgreed)` (lines 350-361):

```csharp
            if (State.TradeStartedSent && !string.IsNullOrWhiteSpace(State.UserId)
                && (!ItemsEqual(match.UserItems, State.LastUserItems)
                    || !ItemsEqual(match.BotItems, State.LastBotItems)))
            {
                json.Add(MessageFactory.TradeUpdated(
                    _botId,
                    State.UserId,
                    match.UserItems,
                    match.BotItems,
                    State.CurrentBotTradeId));
                emittedUpdated = true;
                State.LastUserItems = match.UserItems;
                State.LastBotItems = match.BotItems;
            }
```

Add the private helper at the bottom of the `VisionLoop` class:

```csharp
    private static bool ItemsEqual(IReadOnlyList<TradeItemDto> a, IReadOnlyList<TradeItemDto> b)
    {
        if (a.Count != b.Count)
            return false;
        static string Key(TradeItemDto item) =>
            $"{item.Name}:{item.Category}:{item.Quantity}".ToLowerInvariant();
        return a.Select(Key).OrderBy(k => k, StringComparer.Ordinal)
            .SequenceEqual(b.Select(Key).OrderBy(k => k, StringComparer.Ordinal));
    }
```

`BotSessionState.ResetTrade()` already resets `LastUserItems`/`LastBotItems` to `[]`, so the next trade starts from a clean baseline. No state changes needed.

- [ ] **Step 4: Run the full suite**

Run: `dotnet test BloxSwaps.BotAgent.sln`
Expected: all PASS. Watch `SlotMatcherTests` and `VisionLoopAcceptColorTests` in particular — `trade_accept_requested` emission (the second inner block) is intentionally untouched.

- [ ] **Step 5: Commit**

```bash
git add src/BloxSwaps.BotAgent.Core/VisionLoop.cs tests/BloxSwaps.BotAgent.Tests/TradeUpdatedDedupTests.cs
git commit -m "fix: emit trade_updated only when trade items change"
```

---

### Task 3: In-memory OCR bitmap (performance)

`WindowsOcrEngine.RecognizeAsync` writes every OCR crop to a `%TEMP%` PNG, reopens it through `StorageFile`/`BitmapDecoder`, then deletes it — 10-30 disk round-trips per 250ms tick. `SoftwareBitmap.CreateCopyFromBuffer` builds the bitmap straight from the in-memory BGRA buffer. Also fix the double-preprocessing (callers already binarize; the engine binarized again) and the `LogOnce` flag that silences every OCR error after the first one forever.

**Files:**
- Modify: `src/BloxSwaps.BotAgent/Ocr/WindowsOcrEngine.cs` (whole file)
- Modify: `src/BloxSwaps.BotAgent.Core/VisionLoop.cs:104-106` (`ReadFullOcr` / `ReadOcrFrame`)
- Test: `tests/BloxSwaps.BotAgent.Tests/VisionLoopOcrInputTests.cs` (create)

**Interfaces:**
- Consumes: `RgbImage.Bgra`, `OcrPreprocess.ForOcr(RgbImage)`, `IOcrReader` (unchanged).
- Produces: contract change — **`WindowsOcrEngine` no longer preprocesses; every caller passes an already-binarized image.** `LayoutOcr.Read` (used for all region reads) and `VisionLoop.ReadSlotOcr` / `MatchInventoryGrid` already do this. `VisionLoop.ReadFullOcr` / `ReadOcrFrame` are the only raw callers and get wrapped in this task.

- [ ] **Step 1: Write the failing test (preprocess ownership)**

`WindowsOcrEngine` itself is WinRT-bound and untestable from the Core-only test project, so pin the caller-side contract instead. Create `tests/BloxSwaps.BotAgent.Tests/VisionLoopOcrInputTests.cs`:

```csharp
using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Tests;

public class VisionLoopOcrInputTests
{
    [Fact]
    public void ReadFullOcr_hands_the_engine_a_binarized_image()
    {
        var spy = new SpyOcr();
        var loop = new VisionLoop("1", new UiLayout(), [], Path.GetTempPath(), spy, new NoUserIds());
        loop.ReadFullOcr(RgbImage.Solid(64, 64, 120, 130, 140));
        Assert.True(spy.LastWasBinary, "engine must receive black/white pixels only");

        loop.ReadOcrFrame(RgbImage.Solid(64, 64, 120, 130, 140));
        Assert.True(spy.LastWasBinary);
    }

    private sealed class SpyOcr : IOcrReader
    {
        public bool LastWasBinary { get; private set; }

        public string Recognize(RgbImage image)
        {
            LastWasBinary = IsBinary(image);
            return "";
        }

        public OcrFrameResult RecognizeFrame(RgbImage image)
        {
            LastWasBinary = IsBinary(image);
            return new OcrFrameResult();
        }

        private static bool IsBinary(RgbImage image)
        {
            for (var i = 0; i < image.Bgra.Length; i += 4)
            {
                if (image.Bgra[i] is not (0 or 255))
                    return false;
            }
            return true;
        }
    }

    private sealed class NoUserIds : IUserIdResolver
    {
        public Task<string?> ResolveUserIdAsync(string username, CancellationToken cancellationToken = default) =>
            Task.FromResult<string?>(null);
    }
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `dotnet test BloxSwaps.BotAgent.sln --filter FullyQualifiedName~VisionLoopOcrInputTests`
Expected: FAIL — `ReadFullOcr` currently passes the raw gray frame straight through.

- [ ] **Step 3: Wrap the raw callers**

In `src/BloxSwaps.BotAgent.Core/VisionLoop.cs`, replace lines 104-106:

```csharp
    public string ReadFullOcr(RgbImage frame) => _ocr.Recognize(OcrPreprocess.ForOcr(frame));

    public OcrFrameResult ReadOcrFrame(RgbImage frame) => _ocr.RecognizeFrame(OcrPreprocess.ForOcr(frame));
```

- [ ] **Step 4: Run test to verify it passes**

Run: `dotnet test BloxSwaps.BotAgent.sln --filter FullyQualifiedName~VisionLoopOcrInputTests`
Expected: PASS.

- [ ] **Step 5: Rewrite the engine (in-memory bitmap, no engine-side preprocess, distinct-error logging)**

Replace the body of `src/BloxSwaps.BotAgent/Ocr/WindowsOcrEngine.cs` with:

```csharp
using System.Runtime.InteropServices.WindowsRuntime;
using BloxSwaps.BotAgent.Core;
using BloxSwaps.BotAgent.Core.Vision;
using Windows.Graphics.Imaging;
using Windows.Media.Ocr;

namespace BloxSwaps.BotAgent.Ocr;

/// <summary>
/// Windows.Media.Ocr adapter. Callers own preprocessing (LayoutOcr / VisionLoop binarize the
/// crop first); this class only converts the BGRA buffer to a SoftwareBitmap in memory —
/// no temp PNG, no disk I/O on the vision tick.
/// </summary>
internal sealed class WindowsOcrEngine : IOcrReader
{
    private readonly OcrEngine? _engine = OcrEngine.TryCreateFromUserProfileLanguages();
    private readonly HashSet<string> _loggedFailures = [];

    public string Recognize(RgbImage image) => RecognizeFrame(image).Text;

    public OcrFrameResult RecognizeFrame(RgbImage image)
    {
        if (_engine is null)
        {
            LogOnce("engine unavailable (TryCreateFromUserProfileLanguages returned null)");
            return new OcrFrameResult();
        }

        if (image.Width < 8 || image.Height < 8)
            return new OcrFrameResult();
        return RecognizeAsync(image).GetAwaiter().GetResult();
    }

    private async Task<OcrFrameResult> RecognizeAsync(RgbImage image)
    {
        try
        {
            using var bitmap = SoftwareBitmap.CreateCopyFromBuffer(
                image.Bgra.AsBuffer(),
                BitmapPixelFormat.Bgra8,
                image.Width,
                image.Height,
                BitmapAlphaMode.Premultiplied);
            var result = await _engine!.RecognizeAsync(bitmap);
            return ToFrame(result, image.Width, image.Height);
        }
        catch (Exception ex)
        {
            LogOnce(ex.GetType().Name + ": " + ex.Message);
            return new OcrFrameResult();
        }
    }

    private static OcrFrameResult ToFrame(Windows.Media.Ocr.OcrResult result, int width, int height)
    {
        var words = new List<OcrWordBox>();
        if (result.Lines is not null && width > 0 && height > 0)
        {
            foreach (var line in result.Lines)
            {
                if (line.Words is null)
                    continue;
                foreach (var word in line.Words)
                {
                    var r = word.BoundingRect;
                    words.Add(new OcrWordBox
                    {
                        Text = word.Text ?? "",
                        Box = OcrGeometry.FromPixels(r.X, r.Y, r.Width, r.Height, width, height),
                    });
                }
            }
        }

        return new OcrFrameResult
        {
            Text = result.Text ?? "",
            Words = words,
        };
    }

    /// <summary>Each distinct failure message logs once (capped) — not "first error ever wins".</summary>
    private void LogOnce(string message)
    {
        lock (_loggedFailures)
        {
            if (_loggedFailures.Count >= 8 || !_loggedFailures.Add(message))
                return;
        }

        Console.WriteLine("[ocr] " + message);
    }
}
```

Notes for the implementer:
- `AsBuffer()` comes from `System.Runtime.InteropServices.WindowsRuntime` (available with the `net9.0-windows10.x` TFM this project already uses — check `<TargetFramework>` in `src/BloxSwaps.BotAgent/BloxSwaps.BotAgent.csproj` if the extension is not found; do not add a NuGet package for it without checking first).
- `RgbImage.Bgra` can legally be longer than `Width*Height*4` (constructor allows `>=`); `CreateCopyFromBuffer` reads only what it needs, so no copy/trim is required.
- Keep the sync `IOcrReader` interface — `GetAwaiter().GetResult()` on a console app with no `SynchronizationContext` cannot deadlock, and with disk I/O gone the block is short. Do not refactor the interface to async in this task.

- [ ] **Step 6: Build the Windows host project and run the suite**

Run: `dotnet build src/BloxSwaps.BotAgent/BloxSwaps.BotAgent.csproj && dotnet test BloxSwaps.BotAgent.sln`
Expected: build succeeds, all tests PASS. The engine has no unit tests (WinRT); a live smoke run is the real verification — if a Roblox Player HWND is available: `dotnet run --project src/BloxSwaps.BotAgent/BloxSwaps.BotAgent.csproj` with lab env vars, and confirm `[vision] scene=` lines still classify correctly and no `bloxswaps-ocr-*.png` files appear in `%TEMP%`.

- [ ] **Step 7: Commit**

```bash
git add src/BloxSwaps.BotAgent/Ocr/WindowsOcrEngine.cs src/BloxSwaps.BotAgent.Core/VisionLoop.cs tests/BloxSwaps.BotAgent.Tests/VisionLoopOcrInputTests.cs
git commit -m "fix: build OCR SoftwareBitmap in memory instead of temp PNG round-trip"
```

---

### Task 4: Serialize concurrent capture (stability)

The receive loop (`AgentHost.HandleActionAsync`, `MapAcceptUntilReadyAsync`, `WaitForConfirmPromptAsync`, inventory snapshot) calls `CaptureClient()` while the vision loop does the same on another task. Both reach `WindowsGraphicsCapture.TryCapture`, which uses the shared `ID3D11DeviceContext` for `CopyResource`/`Map`/`Unmap`. The D3D11 immediate context is not thread-safe — this can corrupt frames or crash. Fix: one lock inside `HwndFrameSource.Capture` so all capture goes through a single gate.

**Files:**
- Modify: `src/BloxSwaps.BotAgent/Capture/HwndFrameSource.cs:31-53`

**Interfaces:**
- Consumes: existing retry loop (15 × 40ms).
- Produces: `Capture()` — same signature, now thread-safe. Worst case a caller waits ~600ms behind a full retry cycle; both call sites already tolerate multi-hundred-ms latency (vision tick delay, accept poll loop).

- [ ] **Step 1: Add the gate**

In `src/BloxSwaps.BotAgent/Capture/HwndFrameSource.cs`, add a field and wrap the existing `Capture` body:

```csharp
    private readonly object _captureGate = new();

    public RgbImage Capture()
    {
        // Vision tick and Nest-action handlers capture concurrently; the shared
        // ID3D11DeviceContext in WindowsGraphicsCapture is not thread-safe.
        lock (_captureGate)
        {
            Exception? last = null;
            for (var i = 0; i < 15; i++)
            {
                try
                {
                    var frame = _wgc.TryCapture();
                    if (frame is not null)
                        return frame;
                }
                catch (Exception ex)
                {
                    last = ex;
                }

                Thread.Sleep(40);
            }

            throw CaptureBackendPolicy.Halt(
                last,
                last is null ? "Windows.Graphics.Capture produced no frame" : null);
        }
    }
```

Keep everything else in the file unchanged (constructor halt paths, `LastBackend`, `Dispose`).

- [ ] **Step 2: Build and run the suite**

Run: `dotnet build src/BloxSwaps.BotAgent/BloxSwaps.BotAgent.csproj && dotnet test BloxSwaps.BotAgent.sln`
Expected: build succeeds, all PASS. There is no unit test for this class (needs a real HWND) — the deliverable is the lock plus a green build. Do not attempt to fake an HWND in tests.

- [ ] **Step 3: Commit**

```bash
git add src/BloxSwaps.BotAgent/Capture/HwndFrameSource.cs
git commit -m "fix: serialize WGC capture across vision and receive loops"
```

Known gap left open on purpose (document, don't fix here): `BotSessionState` fields (`CurrentBotTradeId`, `LastBotInventory`, `OfferFill`) are still written by the receive loop while the vision tick reads them. These are single reference/int assignments (no tearing); the remaining logical race is accepted for now. Do not add locking around session state in this task.

---

### Task 5: Verify the lobby-mode startup sequence (reliability)

`MaybeSelectLobbyMode` clicks Server, waits 450ms, blindly clicks Lobby, and sets `LobbyModeSelected = true` forever — with no check that the Server Settings panel actually opened. One missed Server click means the bot never selects lobby mode for the whole process. Fix: before the Lobby click, OCR the Modes panel region; if the panel text isn't there, re-click Server (max 3 attempts, 2s apart). After attempts are exhausted, fall back to the old blind click once so behavior is never worse than today.

**Files:**
- Modify: `src/BloxSwaps.BotAgent.Core/SceneAutoClick.cs` (extend `LobbyModeStartup`)
- Modify: `src/BloxSwaps.BotAgent.Core/Abstractions.cs` (`BotSessionState`, one new field)
- Modify: `src/BloxSwaps.BotAgent.Core/VisionLoop.cs:267-297` (`MaybeSelectLobbyMode`)
- Test: `tests/BloxSwaps.BotAgent.Tests/SceneAutoClickTests.cs` (extend; update any existing lobby-startup tests that relied on the blind click)

**Interfaces:**
- Consumes: `OcrFuzzy.ContainsPhrase(string, string)` (namespace `BloxSwaps.BotAgent.Core.Vision`), `LayoutOcr.Read`, `ButtonAim.Server` / `ButtonAim.LobbyMode`, `TimeProvider` already injected into `VisionLoop`.
- Produces:
  - `LobbyModeStartup.ModesPanelVisible(string modesOcr)` — bool.
  - `LobbyModeStartup.ShouldRetryServer(SceneKind scene, bool alreadySelected, bool serverClicked, int attempts, DateTimeOffset lastClickAt, DateTimeOffset now)` — bool.
  - `LobbyModeStartup.ServerRetryAfterMs = 2000`, `LobbyModeStartup.MaxServerAttempts = 3`.
  - `BotSessionState.LobbyServerAttempts` — `int`, counts Server clicks this process.

- [ ] **Step 1: Read the existing lobby-startup tests**

Read `tests/BloxSwaps.BotAgent.Tests/SceneAutoClickTests.cs` fully before editing. Any test that drives two Lobby ticks with an empty-OCR fake and expects `lobby_mode` on the second tick will now need either (a) a fake OCR that returns "Modes Lobby" for the `LobbyModes` region crop, or (b) advancing the injected `TimeProvider` past 3 retries to hit the blind fallback. Prefer (a) — it tests the happy path.

- [ ] **Step 2: Write the failing tests**

Append to `tests/BloxSwaps.BotAgent.Tests/SceneAutoClickTests.cs`:

```csharp
public class LobbyModeVerifyTests
{
    [Fact]
    public void Modes_panel_visibility_is_fuzzy_ocr()
    {
        Assert.True(LobbyModeStartup.ModesPanelVisible("Server Settings Modes Lobby Casual"));
        Assert.True(LobbyModeStartup.ModesPanelVisible("MODES\nLoby"));
        Assert.False(LobbyModeStartup.ModesPanelVisible(""));
        Assert.False(LobbyModeStartup.ModesPanelVisible("WAITING FOR YOUR TURN"));
    }

    [Fact]
    public void Server_is_reclicked_when_panel_never_opens()
    {
        var t0 = DateTimeOffset.UtcNow;
        Assert.False(LobbyModeStartup.ShouldRetryServer(
            SceneKind.Lobby, alreadySelected: false, serverClicked: true,
            attempts: 1, lastClickAt: t0, now: t0.AddMilliseconds(500)));
        Assert.True(LobbyModeStartup.ShouldRetryServer(
            SceneKind.Lobby, alreadySelected: false, serverClicked: true,
            attempts: 1, lastClickAt: t0, now: t0.AddMilliseconds(2100)));
        Assert.False(LobbyModeStartup.ShouldRetryServer(
            SceneKind.Lobby, alreadySelected: false, serverClicked: true,
            attempts: LobbyModeStartup.MaxServerAttempts, lastClickAt: t0, now: t0.AddSeconds(10)));
    }
}
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `dotnet test BloxSwaps.BotAgent.sln --filter FullyQualifiedName~LobbyModeVerifyTests`
Expected: FAIL to compile (`ModesPanelVisible` / `ShouldRetryServer` don't exist yet). A compile failure counts as the red step here.

- [ ] **Step 4: Extend `LobbyModeStartup` and `BotSessionState`**

In `src/BloxSwaps.BotAgent.Core/SceneAutoClick.cs` add `using BloxSwaps.BotAgent.Core.Vision;` at the top and extend `LobbyModeStartup`:

```csharp
    public const int ServerRetryAfterMs = 2000;

    public const int MaxServerAttempts = 3;

    /// <summary>Server Settings panel is open when its Modes copy OCRs in the LobbyModes region.</summary>
    public static bool ModesPanelVisible(string modesOcr) =>
        OcrFuzzy.ContainsPhrase(modesOcr, "modes") || OcrFuzzy.ContainsPhrase(modesOcr, "lobby");

    public static bool ShouldRetryServer(
        SceneKind scene,
        bool alreadySelected,
        bool serverClicked,
        int attempts,
        DateTimeOffset lastClickAt,
        DateTimeOffset now) =>
        ShouldSelect(scene, alreadySelected)
        && serverClicked
        && attempts < MaxServerAttempts
        && now - lastClickAt >= TimeSpan.FromMilliseconds(ServerRetryAfterMs);
```

In `src/BloxSwaps.BotAgent.Core/Abstractions.cs`, add to `BotSessionState` next to `LobbyServerClicked`:

```csharp
    /// <summary>Server HUD clicks this process (lobby-mode startup re-clicks up to MaxServerAttempts).</summary>
    public int LobbyServerAttempts { get; set; }
```

- [ ] **Step 5: Rework `MaybeSelectLobbyMode`**

In `src/BloxSwaps.BotAgent.Core/VisionLoop.cs`, replace `MaybeSelectLobbyMode` (lines 267-297) with:

```csharp
    private ButtonAimResult? MaybeSelectLobbyMode(
        List<ClickCommand> clicks,
        RgbImage frame)
    {
        if (LobbyModeStartup.ShouldClickServer(SceneKind.Lobby, State.LobbyModeSelected, State.LobbyServerClicked))
            return ClickServer(clicks, frame);

        if (!LobbyModeStartup.ShouldClickLobbyMode(
                SceneKind.Lobby,
                State.LobbyModeSelected,
                State.LobbyServerClicked,
                State.LastAutoClickAt,
                _time.GetUtcNow()))
            return null;

        var modes = LayoutOcr.Read(_ocr, frame, _layout.LobbyModes);
        if (!LobbyModeStartup.ModesPanelVisible(modes.Text)
            && State.LobbyServerAttempts < LobbyModeStartup.MaxServerAttempts)
        {
            // Panel not open — the Server click likely missed. Re-click instead of
            // clicking Lobby into empty world geometry. Blind fallback after max attempts.
            return LobbyModeStartup.ShouldRetryServer(
                    SceneKind.Lobby,
                    State.LobbyModeSelected,
                    State.LobbyServerClicked,
                    State.LobbyServerAttempts,
                    State.LastAutoClickAt,
                    _time.GetUtcNow())
                ? ClickServer(clicks, frame)
                : null;
        }

        var lobby = ButtonAim.LobbyMode(modes.Words, frame, _templates, _layout.LobbyMode);
        clicks.Add(new ClickCommand { Name = "lobby_mode", Point = lobby.Point });
        State.LobbyModeSelected = true;
        State.LastAutoClickName = "lobby_mode";
        State.LastAutoClickAt = _time.GetUtcNow();
        return lobby;
    }

    private ButtonAimResult ClickServer(List<ClickCommand> clicks, RgbImage frame)
    {
        var hud = LayoutOcr.Read(_ocr, frame, _layout.LobbyHud);
        var aim = ButtonAim.Server(hud.Words, frame, _templates, _layout.Server);
        clicks.Add(new ClickCommand { Name = "server", Point = aim.Point });
        State.LobbyServerClicked = true;
        State.LobbyServerAttempts++;
        State.LastAutoClickName = "server";
        State.LastAutoClickAt = _time.GetUtcNow();
        return aim;
    }
```

Semantics recap: panel visible → click Lobby (done). Panel not visible and attempts remain → re-click Server every 2s. Attempts exhausted → the `State.LobbyServerAttempts < MaxServerAttempts` guard falls through to the blind Lobby click (old behavior), so the agent can never do *worse* than before this task.

- [ ] **Step 6: Update existing lobby-startup tests and run the suite**

Run: `dotnet test BloxSwaps.BotAgent.sln`
Any pre-existing `SceneAutoClickTests` lobby test that used an empty-OCR fake and expected `lobby_mode` on the second tick: give its fake OCR "Modes Lobby" text for the second tick (happy path), or assert the new retry behavior explicitly. Then add one `VisionLoop`-level test in the same file:

```csharp
public class LobbyModeVerifyLoopTests
{
    [Fact]
    public async Task Lobby_click_waits_for_the_modes_panel()
    {
        var time = new FakeTime(DateTimeOffset.UtcNow);
        var ocr = new ScriptedOcr();
        var loop = new VisionLoop("1", new UiLayout(), [], Path.GetTempPath(), ocr, new NoUserIds(), time);
        var lobby = SceneClassifier.StampMarker(
            RgbImage.Solid(PlayerClientSize.Width, PlayerClientSize.Height, 18, 18, 18),
            SceneKind.Lobby);

        var first = await loop.TickAsync(lobby);
        Assert.Contains(first.AutoClicks, c => c.Name == "server");

        // Panel never opened; before the retry window nothing fires.
        time.Advance(TimeSpan.FromMilliseconds(500));
        var second = await loop.TickAsync(lobby);
        Assert.Empty(second.AutoClicks);

        // Retry window elapsed, still no panel: Server again — not a blind lobby_mode.
        time.Advance(TimeSpan.FromMilliseconds(1600));
        var third = await loop.TickAsync(lobby);
        Assert.Contains(third.AutoClicks, c => c.Name == "server");
        Assert.DoesNotContain(third.AutoClicks, c => c.Name == "lobby_mode");

        // Panel opens: lobby_mode fires and the sequence latches.
        ocr.ModesText = "Server Settings Modes Lobby";
        time.Advance(TimeSpan.FromMilliseconds(500));
        var fourth = await loop.TickAsync(lobby);
        Assert.Contains(fourth.AutoClicks, c => c.Name == "lobby_mode");
        Assert.True(fourth.LobbyModeSelected);
    }

    private sealed class ScriptedOcr : IOcrReader
    {
        public string ModesText { get; set; } = "";

        // LobbyModes region is the only mid-frame crop this test OCRs with text.
        public string Recognize(RgbImage image) => ModesText;
    }

    private sealed class FakeTime(DateTimeOffset start) : TimeProvider
    {
        private DateTimeOffset _now = start;

        public void Advance(TimeSpan by) => _now += by;

        public override DateTimeOffset GetUtcNow() => _now;
    }
}
```

Caution: `ScriptedOcr.Recognize` returning `ModesText` for *every* crop can accidentally make the scene classifier see "Lobby ..." text — the marker stamp wins classification first, so this is fine; but if a scene assertion misbehaves, scope the fake by crop size the way `NameBandOcr` does in Task 2. Reuse `NoUserIds` from the same file if one already exists there; otherwise copy the two-line class in.
Expected: all PASS.

- [ ] **Step 7: Commit**

```bash
git add src/BloxSwaps.BotAgent.Core/SceneAutoClick.cs src/BloxSwaps.BotAgent.Core/Abstractions.cs src/BloxSwaps.BotAgent.Core/VisionLoop.cs tests/BloxSwaps.BotAgent.Tests/SceneAutoClickTests.cs
git commit -m "fix: verify server settings panel before lobby-mode click, retry missed server clicks"
```

---

### Task 6: Cleanup — dead tie-break, duplicate sidebar OCR

Two small correctness/waste items. (a) `SlotMatcher.FindCatalogItem` has two conditionals whose branches are identical — dead code implying an unwritten tie-break. (b) On every TradeRequest tick the sidebar is OCR'd twice: once inside the scene pass (`SceneOcrRegions` includes `RequestSidebar`) and again in the TradeRequest branch.

**Files:**
- Modify: `src/BloxSwaps.BotAgent.Core/Vision/SlotMatcher.cs:105-134`
- Modify: `src/BloxSwaps.BotAgent.Core/Vision/OcrGeometry.cs` (new `WordsWithin` helper)
- Modify: `src/BloxSwaps.BotAgent.Core/VisionLoop.cs:139-146`
- Test: `tests/BloxSwaps.BotAgent.Tests/OcrGeometryTests.cs` (extend)

**Interfaces:**
- Consumes: `OcrWordBox` (`Text`, `Box: NormalizedRect`), `OcrFrameResult.Words` from `LayoutOcr.ReadMany` (already frame-relative — `MapToFrame` runs inside `Read`).
- Produces: `OcrGeometry.WordsWithin(IReadOnlyList<OcrWordBox> words, NormalizedRect rect)` returning `IReadOnlyList<OcrWordBox>` — words whose box center falls inside `rect`.

- [ ] **Step 1: Write the failing test for `WordsWithin`**

Append to `tests/BloxSwaps.BotAgent.Tests/OcrGeometryTests.cs`:

```csharp
[Fact]
public void WordsWithin_keeps_words_whose_center_is_inside_the_rect()
{
    var sidebar = new NormalizedRect { X = 0.75, Y = 0.10, W = 0.25, H = 0.50 };
    var inside = new OcrWordBox
    {
        Text = "Accept",
        Box = new NormalizedRect { X = 0.88, Y = 0.24, W = 0.05, H = 0.03 },
    };
    var outside = new OcrWordBox
    {
        Text = "Server",
        Box = new NormalizedRect { X = 0.05, Y = 0.95, W = 0.05, H = 0.03 },
    };
    var kept = OcrGeometry.WordsWithin([inside, outside], sidebar);
    Assert.Equal("Accept", Assert.Single(kept).Text);
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `dotnet test BloxSwaps.BotAgent.sln --filter FullyQualifiedName~OcrGeometryTests`
Expected: compile FAIL (`WordsWithin` doesn't exist).

- [ ] **Step 3: Implement `WordsWithin`**

Add to `src/BloxSwaps.BotAgent.Core/Vision/OcrGeometry.cs`:

```csharp
    /// <summary>Words whose box center falls inside the frame-relative rect.</summary>
    public static IReadOnlyList<OcrWordBox> WordsWithin(
        IReadOnlyList<OcrWordBox> words,
        NormalizedRect rect)
    {
        var kept = new List<OcrWordBox>();
        foreach (var word in words)
        {
            var cx = word.Box.X + word.Box.W / 2;
            var cy = word.Box.Y + word.Box.H / 2;
            if (cx >= rect.X && cx <= rect.X + rect.W && cy >= rect.Y && cy <= rect.Y + rect.H)
                kept.Add(word);
        }

        return kept;
    }
```

- [ ] **Step 4: Reuse scene-pass words in the TradeRequest branch**

In `src/BloxSwaps.BotAgent.Core/VisionLoop.cs`, replace the `SceneKind.TradeRequest` case (lines 139-146):

```csharp
            case SceneKind.TradeRequest:
                // SceneOcrRegions already OCR'd the sidebar this tick; reuse those words
                // instead of a second crop+OCR round-trip of the same region.
                var sidebarWords = OcrGeometry.WordsWithin(sceneOcr.Words, _layout.RequestSidebar);
                var acceptAim = ButtonAim.TradeRequestAccept(sidebarWords, frame, _templates, _layout.TradeRequestAccept);
                aimSource = acceptAim.Source;
                ocrBox = acceptAim.OcrBox;
                templateBox = acceptAim.TemplateBox;
                (skipped, retry) = MaybeAutoClick(clicks, scene, "trade_request_accept", acceptAim.Point);
                break;
```

- [ ] **Step 5: Remove the dead tie-break in `FindCatalogItem`**

In `src/BloxSwaps.BotAgent.Core/Vision/SlotMatcher.cs`, replace lines 123-133 with:

```csharp
        if (!string.IsNullOrWhiteSpace(category))
        {
            var typed = named.Where(c =>
                string.Equals(c.Type, category, StringComparison.OrdinalIgnoreCase)).ToList();
            if (typed.Count > 0)
                return typed[0];
        }

        // Ambiguous names resolve to the first fuzzy hit; per-icon disambiguation
        // happens upstream via perceptual hash (see MatchCrop / ImageMatches).
        return named[0];
```

- [ ] **Step 6: Run the full suite**

Run: `dotnet test BloxSwaps.BotAgent.sln`
Expected: all PASS. `TradeRequestAcceptTests` are the canary for step 4 — they exercise the full aim stack over the real 1080p fixture frame. If an aim test fails, check whether the fixture's fake OCR feeds words through `TickAsync` (scene-pass words now must contain the sidebar words) versus calling `ButtonAim.TradeRequestAccept` directly (unaffected).

- [ ] **Step 7: Commit**

```bash
git add src/BloxSwaps.BotAgent.Core/Vision/OcrGeometry.cs src/BloxSwaps.BotAgent.Core/Vision/SlotMatcher.cs src/BloxSwaps.BotAgent.Core/VisionLoop.cs tests/BloxSwaps.BotAgent.Tests/OcrGeometryTests.cs
git commit -m "refactor: reuse scene-pass sidebar OCR and drop dead catalog tie-break"
```

---

## Deferred (documented, not in this plan)

- **Fixture-frame classifier regression tests** — `fixtures/scenes/*/frame.png` exist, but running real OCR over them needs `WindowsOcrEngine`, which lives in the host project the test project doesn't reference (Core-only, different TFM). Needs a separate Windows-TFM test assembly; out of scope here.
- **`BotSessionState` locking** — accepted logical race, see Task 4 note.
- **Async `IOcrReader`** — interface refactor deferred; Task 3 removes the reason it hurt.
- **Non-English locale keywords, template/cluster UI-scale drift, `TradeUsername` fragment labels (`"er"`, `"offe"`), `IsConfirmPrompt("sure")` looseness** — brittle heuristics list from review; each needs live-lab calibration data before code changes are safe.
