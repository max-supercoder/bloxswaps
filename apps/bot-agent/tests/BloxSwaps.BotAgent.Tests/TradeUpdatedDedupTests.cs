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
