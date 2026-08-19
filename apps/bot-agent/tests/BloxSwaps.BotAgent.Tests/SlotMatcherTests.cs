using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Tests;

public class SlotMatcherTests
{
    [Fact]
    public void Agreeing_icon_and_ocr_emit_named_item()
    {
        var icon = UniqueIcon(40, 180, 90);
        var catalog = new[]
        {
            new HashedCatalogItem
            {
                InGameName = "Shadow",
                DisplayName = "Shadow",
                Type = "Weapons",
                Hash = PerceptualHash.Compute(icon),
            },
        };
        var match = SlotMatcher.MatchCrop(0, SlotSide.User, icon, catalog, "Shadov");
        Assert.True(match.Agreed);
        Assert.Equal("Shadow", match.InGameName);
    }

    [Fact]
    public void Same_display_name_picks_the_closer_catalog_image()
    {
        var iconA = UniqueIcon(200, 40, 40);
        var iconB = UniqueIcon(40, 40, 200);
        var catalog = new[]
        {
            new HashedCatalogItem
            {
                Id = "id-a",
                InGameName = "Default Knife",
                DisplayName = "Default Knife",
                Type = "Weapons",
                Hash = PerceptualHash.Compute(iconA),
            },
            new HashedCatalogItem
            {
                Id = "id-b",
                InGameName = "Default Knife",
                DisplayName = "Default Knife",
                Type = "Chroma",
                Hash = PerceptualHash.Compute(iconB),
            },
        };

        var matchB = SlotMatcher.MatchCrop(0, SlotSide.Bot, iconB, catalog, "Default Knife");
        Assert.True(matchB.Agreed);
        Assert.Equal("Chroma", matchB.Category);
        Assert.True(SlotMatcher.ImageMatches(matchB, catalog[1]));
        Assert.False(SlotMatcher.ImageMatches(matchB, catalog[0]));
    }

    [Fact]
    public void Disagreeing_icon_and_ocr_does_not_agree()
    {
        var icon = UniqueIcon(40, 180, 90);
        var catalog = new[]
        {
            new HashedCatalogItem
            {
                InGameName = "Shadow",
                DisplayName = "Shadow",
                Type = "Weapons",
                Hash = PerceptualHash.Compute(icon),
            },
        };
        var match = SlotMatcher.MatchCrop(0, SlotSide.User, icon, catalog, "Luger");
        Assert.False(match.Agreed);
        Assert.Contains("ocr=Luger", match.DisagreeReason);
    }

    [Fact]
    public void Disagree_dumps_annotated_pngs()
    {
        var dir = Path.Combine(Path.GetTempPath(), "bloxswaps-frames-" + Guid.NewGuid().ToString("N"));
        var icon = UniqueIcon(200, 40, 40);
        var catalog = new[]
        {
            new HashedCatalogItem
            {
                InGameName = "Shadow",
                DisplayName = "Shadow",
                Type = "Weapons",
                Hash = PerceptualHash.Compute(icon),
            },
        };
        var match = SlotMatcher.MatchCrop(0, SlotSide.User, icon, catalog, "Luger");
        var result = new SlotMatchResult { UserSlots = [match], BotSlots = [] };
        var frame = RgbImage.Solid(64, 64, 10, 10, 10);
        var files = FrameDump.DumpDisagreement(dir, frame, result);
        Assert.NotEmpty(files);
        Assert.Contains(files, f => f.EndsWith("_annotated.png", StringComparison.OrdinalIgnoreCase));
        Assert.All(files, f => Assert.True(File.Exists(f)));
    }

    [Fact]
    public void Disagree_dumps_are_throttled_and_capped()
    {
        var t0 = new DateTimeOffset(2026, 8, 20, 0, 0, 0, TimeSpan.Zero);
        Assert.True(FrameDump.ShouldDump(default, t0));
        Assert.False(FrameDump.ShouldDump(t0, t0.AddSeconds(2)));
        Assert.True(FrameDump.ShouldDump(t0, t0.AddSeconds(5)));

        var dir = Path.Combine(Path.GetTempPath(), "bloxswaps-frames-cap-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(dir);
        try
        {
            var frame = RgbImage.Solid(32, 32, 10, 10, 10);
            var crop = UniqueIcon(200, 40, 40);
            var result = new SlotMatchResult
            {
                UserSlots =
                [
                    new SlotMatch
                    {
                        Index = 0,
                        Side = SlotSide.User,
                        Empty = false,
                        Agreed = false,
                        OcrName = "Luger",
                        InGameName = "Shadow",
                        Crop = crop,
                    },
                ],
                BotSlots = [],
            };
            for (var i = 0; i < FrameDump.KeepDumps + 4; i++)
                FrameDump.DumpDisagreement(dir, frame, result, stampSuffix: i.ToString("000"));
            FrameDump.Prune(dir);
            var leftover = Directory.GetFiles(dir, "*.png")
                .Where(f => !f.EndsWith(OverlayDump.LiveFileName, StringComparison.OrdinalIgnoreCase)
                    && !f.EndsWith("_overlay.png", StringComparison.OrdinalIgnoreCase))
                .ToArray();
            Assert.True(leftover.Length <= FrameDump.KeepDumps);
        }
        finally
        {
            try { Directory.Delete(dir, true); } catch { /* ignore */ }
        }
    }

    [Fact]
    public async Task VisionLoop_does_not_emit_named_trade_updated_on_disagree()
    {
        var layout = new UiLayout();
        var icon = UniqueIcon(40, 180, 90);
        var catalog = new[]
        {
            new HashedCatalogItem
            {
                InGameName = "Shadow",
                DisplayName = "Shadow",
                Type = "Weapons",
                Hash = PerceptualHash.Compute(icon),
            },
        };
        var dumpDir = Path.Combine(Path.GetTempPath(), "bloxswaps-disagree-" + Guid.NewGuid().ToString("N"));
        var loop = new VisionLoop(
            "1",
            layout,
            catalog,
            dumpDir,
            new MapOcr(new Dictionary<string, string> { ["default"] = "Luger" }),
            new FixedUserIds());

        var frame = SceneClassifier.StampMarker(RgbImage.Solid(640, 360, 18, 18, 18), SceneKind.TradeWindow);
        PaintSlot(frame, layout.UserSlots[0], icon);
        loop.State.TradeStartedSent = true;
        loop.State.UserId = "5";
        loop.State.Username = "x";
        loop.State.CurrentBotTradeId = 3;

        var tick = await loop.TickAsync(frame);
        Assert.False(tick.EmittedNamedTradeUpdated);
        Assert.DoesNotContain(tick.OutboundJson, json => json.Contains("\"type\":\"trade_updated\"", StringComparison.Ordinal));
        Assert.NotEmpty(tick.DumpedFrames);
    }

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

    private static RgbImage UniqueIcon(byte r, byte g, byte b)
    {
        var image = RgbImage.Solid(64, 64, r, g, b);
        image.FillRect(8, 8, 20, 20, (byte)(255 - r), g, b);
        image.FillRect(30, 30, 18, 18, r, (byte)(255 - g), b);
        return image;
    }

    private static void PaintSlot(RgbImage frame, NormalizedRect rect, RgbImage icon)
    {
        var x = (int)(rect.X * frame.Width);
        var y = (int)(rect.Y * frame.Height);
        var w = Math.Max(8, (int)(rect.W * frame.Width));
        var h = Math.Max(8, (int)(rect.H * frame.Height));
        var resized = icon.Resize(w, h);
        for (var py = 0; py < h; py++)
        {
            for (var px = 0; px < w; px++)
            {
                var si = (py * w + px) * 4;
                var di = ((y + py) * frame.Width + (x + px)) * 4;
                if (di + 3 >= frame.Bgra.Length) continue;
                frame.Bgra[di] = resized.Bgra[si];
                frame.Bgra[di + 1] = resized.Bgra[si + 1];
                frame.Bgra[di + 2] = resized.Bgra[si + 2];
                frame.Bgra[di + 3] = 255;
            }
        }
    }

    private sealed class MapOcr(Dictionary<string, string> map) : IOcrReader
    {
        public string Recognize(RgbImage image) => map.TryGetValue("default", out var text) ? text : "";
    }

    private sealed class FixedUserIds : IUserIdResolver
    {
        public Task<string?> ResolveUserIdAsync(string username, CancellationToken cancellationToken = default) =>
            Task.FromResult<string?>("5");
    }
}
