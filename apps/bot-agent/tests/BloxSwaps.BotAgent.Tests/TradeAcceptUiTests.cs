using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Tests;

public class TradeAcceptUiTests
{
    [Fact]
    public void Green_accept_region_is_ready()
    {
        var layout = new UiLayout();
        var frame = FrameWithAccept(layout, 40, 200, 60);
        Assert.Equal(TradeAcceptUi.Look.Green, TradeAcceptUi.Classify(frame, layout));
        Assert.True(TradeAcceptUi.IsReady(frame, layout));
        Assert.False(TradeAcceptUi.IsCooldown(frame, layout));
    }

    [Fact]
    public void Gray_accept_region_is_cooldown()
    {
        var layout = new UiLayout();
        var frame = FrameWithAccept(layout, 90, 92, 95);
        Assert.Equal(TradeAcceptUi.Look.Gray, TradeAcceptUi.Classify(frame, layout));
        Assert.False(TradeAcceptUi.IsReady(frame, layout));
        Assert.True(TradeAcceptUi.IsCooldown(frame, layout));
    }

    [Fact]
    public void Please_wait_ocr_does_not_gate_color()
    {
        var layout = new UiLayout();
        var green = FrameWithAccept(layout, 40, 200, 60);
        Assert.True(TradeAcceptUi.IsReady(green, layout));
        Assert.False(TradeAcceptUi.IsConfirmPrompt("Please wait (4) before accepting"));
        Assert.True(TradeAcceptUi.IsConfirmPrompt("ARE YOU SURE?"));
        Assert.True(TradeAcceptUi.IsConfirmPrompt("are yu sure"));
    }

    public static RgbImage FrameWithAccept(UiLayout layout, byte r, byte g, byte b)
    {
        var frame = RgbImage.Solid(PlayerClientSize.Width, PlayerClientSize.Height, 18, 18, 18);
        var rect = TradeAcceptUi.SampleRect(layout);
        frame.FillRect(
            (int)Math.Round(rect.X * frame.Width),
            (int)Math.Round(rect.Y * frame.Height),
            Math.Max(4, (int)Math.Round(rect.W * frame.Width)),
            Math.Max(4, (int)Math.Round(rect.H * frame.Height)),
            r, g, b);
        return frame;
    }
}

public class CaptureBackendPolicyTests
{
    [Fact]
    public void Wgc_failure_throws_capture_failed_never_printwindow()
    {
        var inner = new ArgumentException("Value does not fall within the expected range.");
        var halt = CaptureBackendPolicy.Halt(inner);
        Assert.StartsWith(CaptureBackendPolicy.FailedPrefix, halt.Message);
        Assert.Contains("Value does not fall within the expected range", halt.Message, StringComparison.Ordinal);
        Assert.Same(inner, halt.InnerException);
        Assert.True(CaptureBackendPolicy.IsHalt(halt));
        Assert.DoesNotContain("PrintWindow", halt.Message, StringComparison.OrdinalIgnoreCase);
    }
}

public class PlayerClientSizeTests
{
    [Fact]
    public void Default_is_1280x720_sixteen_by_nine()
    {
        Assert.Equal(1280, PlayerClientSize.Width);
        Assert.Equal(720, PlayerClientSize.Height);
        Assert.True(PlayerClientSize.IsSixteenByNine(1280, 720));
        Assert.False(PlayerClientSize.IsSixteenByNine(1280, 800));
        Assert.True(PlayerClientSize.Matches(1280, 720));
        Assert.True(PlayerClientSize.Matches(1281, 719));
        Assert.False(PlayerClientSize.Matches(1920, 1080));
    }

    [Fact]
    public void Outer_size_adds_chrome()
    {
        var (w, h) = PlayerClientSize.OuterSize(windowWidth: 1296, windowHeight: 759, clientWidth: 1280, clientHeight: 720);
        Assert.Equal(1296, w);
        Assert.Equal(759, h);
        var grown = PlayerClientSize.OuterSize(1600, 900, 1280, 720);
        Assert.Equal(1600, grown.Width);
        Assert.Equal(900, grown.Height);
    }
}

public class OcrPreprocessTests
{
    [Fact]
    public void Black_text_on_white_stays_black_on_white()
    {
        var src = RgbImage.Solid(32, 16, 255, 255, 255);
        src.FillRect(4, 4, 8, 8, 0, 0, 0);
        var bin = OcrPreprocess.ForOcr(src);
        Assert.Equal((255, 255, 255), Pixel(bin, 0, 0));
        Assert.Equal((0, 0, 0), Pixel(bin, 6, 6));
    }

    [Fact]
    public void Gray_antialiased_ink_becomes_black()
    {
        var src = RgbImage.Solid(16, 16, 245, 245, 245);
        src.FillRect(2, 2, 6, 6, 80, 80, 90);
        var bin = OcrPreprocess.ForOcr(src);
        Assert.Equal((0, 0, 0), Pixel(bin, 4, 4));
        Assert.Equal((255, 255, 255), Pixel(bin, 14, 14));
    }

    private static (byte R, byte G, byte B) Pixel(RgbImage image, int x, int y)
    {
        var i = (y * image.Width + x) * 4;
        return (image.Bgra[i + 2], image.Bgra[i + 1], image.Bgra[i]);
    }
}

public class OcrFuzzyTests
{
    [Fact]
    public void Eighty_percent_similar_is_a_hit()
    {
        Assert.True(OcrFuzzy.Hits("Shadov", "Shadow"));
        Assert.True(OcrFuzzy.ContainsPhrase("YOUR OFFER ACCET DECLINE", "accept"));
        Assert.True(OcrFuzzy.ContainsPhrase("NEW TRADE REQUST FROM canc2087", "new trade request"));
        Assert.False(OcrFuzzy.Hits("Luger", "Shadow"));
        Assert.False(OcrFuzzy.ContainsPhrase("Trade Requests: ON", "new trade request"));
        Assert.False(OcrFuzzy.ContainsPhrase("Trade Requests: ON\nClick on a player to trade", "trade request from"));
    }
}

public class LayoutOcrTests
{
    [Fact]
    public void Remaps_crop_local_boxes_to_the_frame()
    {
        var region = new NormalizedRect { X = 0.780, Y = 0.120, W = 0.220, H = 0.500 };
        var local = new OcrFrameResult
        {
            Text = "Acce t",
            Words =
            [
                new OcrWordBox
                {
                    Text = "Acce t",
                    Box = new NormalizedRect { X = 0.364, Y = 0.12, W = 0.273, H = 0.06 },
                },
            ],
        };
        var mapped = OcrGeometry.MapToFrame(local, region);
        var box = Assert.Single(mapped.Words).Box;
        Assert.InRange(box.X, 0.859, 0.861);
        Assert.InRange(box.Y, 0.179, 0.181);
    }
}

public class VisionLoopAcceptColorTests
{
    [Fact]
    public async Task Trade_accept_requested_fires_on_green_not_gray()
    {
        var layout = new UiLayout();
        var loop = new VisionLoop(
            "1",
            layout,
            [],
            Path.GetTempPath(),
            new EmptyOcr(),
            new NoUserIds());
        loop.State.TradeStartedSent = true;
        loop.State.UserId = "5";
        loop.State.Username = "x";
        loop.State.CurrentBotTradeId = 3;

        var gray = SceneClassifier.StampMarker(
            TradeAcceptUiTests.FrameWithAccept(layout, 90, 92, 95),
            SceneKind.TradeWindow);
        var grayTick = await loop.TickAsync(gray);
        Assert.DoesNotContain(grayTick.OutboundJson, j => j.Contains("trade_accept_requested", StringComparison.Ordinal));

        var green = SceneClassifier.StampMarker(
            TradeAcceptUiTests.FrameWithAccept(layout, 40, 200, 60),
            SceneKind.TradeWindow);
        var greenTick = await loop.TickAsync(green);
        Assert.Contains(greenTick.OutboundJson, j => j.Contains("trade_accept_requested", StringComparison.Ordinal));
    }

    private sealed class EmptyOcr : IOcrReader
    {
        public string Recognize(RgbImage image) => "";
    }

    private sealed class NoUserIds : IUserIdResolver
    {
        public Task<string?> ResolveUserIdAsync(string username, CancellationToken cancellationToken = default) =>
            Task.FromResult<string?>(null);
    }
}
