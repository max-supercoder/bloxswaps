using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Tests;

public class OcrGeometryTests
{
    [Fact]
    public void Pixel_rect_maps_to_0_1_of_the_frame()
    {
        // WinRT OcrWord.BoundingRect is pixels. Aim uses 0–1 of the HWND client.
        var box = OcrGeometry.FromPixels(x: 1722, y: 241, width: 80, height: 28, frameWidth: 1920, frameHeight: 1080);

        Assert.InRange(box.X, 0.896, 0.898);
        Assert.InRange(box.Y, 0.223, 0.224);
        Assert.InRange(box.W, 0.041, 0.042);
        Assert.InRange(box.H, 0.025, 0.027);
    }

    [Fact]
    public void Right_strip_accept_centroid_stays_past_0_75()
    {
        var word = OcrGeometry.Word("Accept", x: 1710, y: 250, width: 90, height: 30, frameWidth: 1920, frameHeight: 1009);
        Assert.True(word.Centroid.X > OcrButtonLocator.TradeRequestMinX);

        var hit = OcrButtonLocator.Find(
            [Word("Accept", 0.40, 0.66, 0.08, 0.04), word],
            "accept",
            minX: OcrButtonLocator.TradeRequestMinX);
        Assert.NotNull(hit);
        Assert.InRange(hit!.X, 0.91, 0.93);
        Assert.InRange(hit.Y, 0.26, 0.27);
    }

    [Fact]
    public void Different_window_size_keeps_the_same_normalized_box()
    {
        var at1080 = OcrGeometry.FromPixels(960, 540, 192, 108, 1920, 1080);
        var at720 = OcrGeometry.FromPixels(640, 360, 128, 72, 1280, 720);
        Assert.Equal(at1080.X, at720.X, 5);
        Assert.Equal(at1080.Y, at720.Y, 5);
        Assert.Equal(at1080.W, at720.W, 5);
        Assert.Equal(at1080.H, at720.H, 5);
    }

    [Fact]
    public void Zero_frame_size_is_an_empty_box()
    {
        var box = OcrGeometry.FromPixels(10, 10, 20, 20, 0, 1080);
        Assert.Equal(0, box.X);
        Assert.Equal(0, box.Y);
        Assert.Equal(0, box.W);
        Assert.Equal(0, box.H);
    }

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

    private static OcrWordBox Word(string text, double x, double y, double w, double h) =>
        new()
        {
            Text = text,
            Box = new NormalizedRect { X = x, Y = y, W = w, H = h },
        };
}
