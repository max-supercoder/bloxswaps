using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core;
using BloxSwaps.BotAgent.Core.Actions;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Tests;

public class OverlayDumpTests
{
    [Fact]
    public void Heartbeat_overwrites_live_overlay_png()
    {
        var dir = NewDir();
        var frame = RgbImage.Solid(200, 120, 8, 8, 8);
        var layout = new UiLayout();

        var first = OverlayDump.Write(dir, frame, layout, SceneKind.Lobby, Utc(12, 0, 0));
        Assert.Equal(Path.Combine(dir, OverlayDump.LiveFileName), first.LivePath);
        Assert.Null(first.TimestampedPath);
        Assert.True(File.Exists(first.LivePath));

        var second = OverlayDump.Write(dir, frame, layout, SceneKind.TradeRequest, Utc(12, 0, 2));
        Assert.Equal(first.LivePath, second.LivePath);
        Assert.Single(Directory.GetFiles(dir, "*.png"));
    }

    [Fact]
    public void Click_also_writes_a_timestamped_copy()
    {
        var dir = NewDir();
        var frame = RgbImage.Solid(200, 120, 8, 8, 8);
        var result = OverlayDump.Write(
            dir,
            frame,
            new UiLayout(),
            SceneKind.TradeRequest,
            Utc(12, 0, 1),
            pendingClicks:
            [
                new ClickCommand { Name = "trade_request_accept", Point = new NormalizedPoint { X = 0.25, Y = 0.75 } },
            ],
            lastClickName: "trade_request_accept",
            timestampedCopy: true);

        Assert.True(File.Exists(result.LivePath));
        Assert.NotNull(result.TimestampedPath);
        Assert.True(File.Exists(result.TimestampedPath));
        Assert.EndsWith("_overlay.png", result.TimestampedPath, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("ROBLOSECURITY", result.TimestampedPath, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("cookie", result.TimestampedPath, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void Overlay_uses_current_layout_click_point()
    {
        var dir = NewDir();
        var frame = RgbImage.Solid(200, 120, 0, 0, 0);
        var layout = new UiLayout
        {
            TradeRequestAccept = new NormalizedPoint { X = 0.25, Y = 0.75 },
        };

        OverlayDump.Write(
            dir,
            frame,
            layout,
            SceneKind.TradeRequest,
            Utc(12, 0, 0),
            pendingClicks:
            [
                new ClickCommand { Name = "trade_request_accept", Point = layout.TradeRequestAccept },
            ]);

        var painted = RgbImage.LoadPng(Path.Combine(dir, OverlayDump.LiveFileName));
        var x = OverlayDump.ToPx(layout.TradeRequestAccept.X, painted.Width);
        var y = OverlayDump.ToPx(layout.TradeRequestAccept.Y, painted.Height);
        Assert.Equal(OverlayDump.Crosshair, Pixel(painted, x, y));
        Assert.Equal((0, 0, 0), Pixel(frame, x, y));
    }

    [Fact]
    public void Overlay_outlines_layout_regions_in_distinct_colors()
    {
        var dir = NewDir();
        var frame = RgbImage.Solid(200, 200, 0, 0, 0);
        var layout = new UiLayout
        {
            UsernameRegion = new NormalizedRect { X = 0.10, Y = 0.20, W = 0.20, H = 0.10 },
            UserSlots = [new NormalizedRect { X = 0.50, Y = 0.20, W = 0.10, H = 0.10 }],
            BotSlots = [new NormalizedRect { X = 0.50, Y = 0.50, W = 0.10, H = 0.10 }],
            InventoryGrid = [new NormalizedRect { X = 0.10, Y = 0.50, W = 0.10, H = 0.10 }],
        };

        OverlayDump.Write(dir, frame, layout, SceneKind.TradeWindow, Utc(12, 0, 0));
        var painted = RgbImage.LoadPng(Path.Combine(dir, OverlayDump.LiveFileName));

        Assert.Equal(OverlayDump.Username, Corner(painted, layout.UsernameRegion));
        Assert.Equal(OverlayDump.UserSlots, Corner(painted, layout.UserSlots[0]));
        Assert.Equal(OverlayDump.BotSlots, Corner(painted, layout.BotSlots[0]));
        Assert.Equal(OverlayDump.Inventory, Corner(painted, layout.InventoryGrid[0]));
    }

    [Fact]
    public void Overlay_marks_ocr_and_template_accept_boxes()
    {
        var dir = NewDir();
        var frame = RgbImage.Solid(200, 120, 0, 0, 0);
        var ocrBox = new NormalizedRect { X = 0.80, Y = 0.30, W = 0.10, H = 0.08 };
        var tmplBox = new NormalizedRect { X = 0.78, Y = 0.50, W = 0.12, H = 0.10 };

        OverlayDump.Write(
            dir,
            frame,
            new UiLayout(),
            SceneKind.TradeRequest,
            Utc(12, 0, 0),
            marks: new OverlayMarks { OcrBox = ocrBox, TemplateBox = tmplBox });

        var painted = RgbImage.LoadPng(Path.Combine(dir, OverlayDump.LiveFileName));
        Assert.Equal(OverlayDump.OcrWord, Corner(painted, ocrBox));
        Assert.Equal(OverlayDump.Template, Corner(painted, tmplBox));
    }

    [Fact]
    public void Overlay_marks_trade_request_accept_and_decline()
    {
        var dir = NewDir();
        var frame = RgbImage.Solid(200, 120, 0, 0, 0);
        var layout = new UiLayout
        {
            TradeRequestAccept = new NormalizedPoint { X = 0.80, Y = 0.40 },
            TradeRequestDecline = new NormalizedPoint { X = 0.90, Y = 0.40 },
        };

        OverlayDump.Write(dir, frame, layout, SceneKind.Lobby, Utc(12, 0, 0));
        var painted = RgbImage.LoadPng(Path.Combine(dir, OverlayDump.LiveFileName));

        Assert.Equal(
            OverlayDump.Accept,
            Pixel(painted, OverlayDump.ToPx(0.80, painted.Width), OverlayDump.ToPx(0.40, painted.Height)));
        Assert.Equal(
            OverlayDump.Decline,
            Pixel(painted, OverlayDump.ToPx(0.90, painted.Width), OverlayDump.ToPx(0.40, painted.Height)));
    }

    [Fact]
    public void Debounce_overlay_does_not_paint_click_crosshair()
    {
        var dir = NewDir();
        var frame = RgbImage.Solid(200, 120, 0, 0, 0);
        var layout = new UiLayout
        {
            TradeRequestAccept = new NormalizedPoint { X = 0.30, Y = 0.60 },
        };

        OverlayDump.Write(
            dir,
            frame,
            layout,
            SceneKind.TradeRequest,
            Utc(12, 0, 0),
            lastClickName: "trade_request_accept");

        var painted = RgbImage.LoadPng(Path.Combine(dir, OverlayDump.LiveFileName));
        var x = OverlayDump.ToPx(0.30, painted.Width);
        var y = OverlayDump.ToPx(0.60, painted.Height);
        Assert.Equal(OverlayDump.Accept, Pixel(painted, x, y));
        Assert.NotEqual(OverlayDump.Crosshair, Pixel(painted, x, y));
    }

    [Fact]
    public void Throttle_is_two_seconds_except_clicks()
    {
        var t0 = Utc(12, 0, 0);
        Assert.True(OverlayDump.ShouldWrite(default, t0, isClick: false));
        Assert.False(OverlayDump.ShouldWrite(t0, t0.AddSeconds(1.9), isClick: false));
        Assert.True(OverlayDump.ShouldWrite(t0, t0.AddSeconds(2), isClick: false));
        Assert.True(OverlayDump.ShouldWrite(t0, t0.AddMilliseconds(1), isClick: true));
    }

    [Fact]
    public void Keeps_a_small_cap_of_timestamped_overlays()
    {
        var dir = NewDir();
        var frame = RgbImage.Solid(32, 32, 0, 0, 0);
        var layout = new UiLayout();
        for (var i = 0; i < OverlayDump.KeepTimestamped + 4; i++)
        {
            OverlayDump.Write(
                dir,
                frame,
                layout,
                SceneKind.Lobby,
                Utc(12, 0, i),
                timestampedCopy: true);
        }

        var stamped = Directory.GetFiles(dir, "*_overlay.png")
            .Where(f => !f.EndsWith(OverlayDump.LiveFileName, StringComparison.OrdinalIgnoreCase))
            .ToArray();
        Assert.Equal(OverlayDump.KeepTimestamped, stamped.Length);
        Assert.True(File.Exists(Path.Combine(dir, OverlayDump.LiveFileName)));
        Assert.True(OverlayDump.KeepTimestamped <= 8);
    }

    [Fact]
    public void Log_line_points_at_repo_live_overlay()
    {
        Assert.Equal(
            "[vision] overlay=apps/bot-agent/debug/frames/live-overlay.png",
            OverlayDump.FormatLogLine());
    }

    [Fact]
    public void Banner_paints_scene_name()
    {
        var dir = NewDir();
        var frame = RgbImage.Solid(320, 180, 0, 0, 0);
        OverlayDump.Write(dir, frame, new UiLayout(), SceneKind.TradeRequest, Utc(12, 0, 0));
        var painted = RgbImage.LoadPng(Path.Combine(dir, OverlayDump.LiveFileName));
        Assert.Equal(OverlayDump.Banner, Pixel(painted, 2, 2));
        Assert.Contains(OverlayDump.BannerText, SampleRow(painted, 6));
    }

    [Fact]
    public void Default_debug_frames_dir_lands_in_the_agent_repo()
    {
        var config = AgentConfig.FromEnvironment(new Dictionary<string, string?>
        {
            ["BOT_ID"] = "1",
            ["BOT_AUTH_TOKEN"] = "tok",
        });
        Assert.EndsWith(Path.Combine("debug", "frames"), config.DebugFramesDir);
        Assert.Contains("bot-agent", config.DebugFramesDir.Replace('\\', '/'), StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("ROBLOSECURITY", config.DebugFramesDir, StringComparison.OrdinalIgnoreCase);
    }

    private static string NewDir()
    {
        var dir = Path.Combine(Path.GetTempPath(), "bloxswaps-overlay-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(dir);
        return dir;
    }

    private static DateTime Utc(int hour, int minute, int second) =>
        new(2026, 8, 19, hour, minute, second, DateTimeKind.Utc);

    private static (byte R, byte G, byte B) Pixel(RgbImage image, int x, int y)
    {
        var i = (y * image.Width + x) * 4;
        return (image.Bgra[i + 2], image.Bgra[i + 1], image.Bgra[i]);
    }

    private static (byte R, byte G, byte B) Corner(RgbImage image, NormalizedRect rect) =>
        Pixel(image, OverlayDump.ToPx(rect.X, image.Width), OverlayDump.ToPx(rect.Y, image.Height));

    private static HashSet<(byte R, byte G, byte B)> SampleRow(RgbImage image, int y)
    {
        var colors = new HashSet<(byte, byte, byte)>();
        for (var x = 0; x < Math.Min(image.Width, 120); x++)
            colors.Add(Pixel(image, x, y));
        return colors;
    }
}
