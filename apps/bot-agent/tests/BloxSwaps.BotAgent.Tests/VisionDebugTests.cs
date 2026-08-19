using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Tests;

public class VisionDebugTests
{
    [Fact]
    public void Heartbeat_is_every_eight_ticks_including_the_first()
    {
        Assert.True(VisionDebug.ShouldHeartbeat(0));
        Assert.False(VisionDebug.ShouldHeartbeat(1));
        Assert.False(VisionDebug.ShouldHeartbeat(7));
        Assert.True(VisionDebug.ShouldHeartbeat(8));
        Assert.True(VisionDebug.ShouldHeartbeat(16));
    }

    [Fact]
    public void Heartbeat_line_matches_lab_format()
    {
        var tick = new VisionTickResult
        {
            Scene = SceneKind.TradeRequest,
            AutoClick = "debounced",
            LastClickName = "trade_request_accept",
            LobbyModeSelected = true,
            TradeStartedSent = false,
            OcrText = "NEW TRADE\nREQUEST FROM:\ncanc2087\nAccept\nDecline",
        };

        var line = VisionDebug.FormatHeartbeat(tick, hwndOk: true, capture: "WGC");
        Assert.Equal(
            "[vision] state=TradeRequest autoClick=debounced lastClick=trade_request_accept lobbyMode=done tradeStarted=false hwndOk=true capture=WGC ocr=\"NEW TRADE REQUEST FROM: canc2087 Accept Decline\"",
            line);
    }

    [Fact]
    public void Heartbeat_includes_aim_source_when_set()
    {
        var tick = new VisionTickResult
        {
            Scene = SceneKind.TradeRequest,
            AutoClick = "debounced",
            LastClickName = "trade_request_accept",
            LobbyModeSelected = true,
            AimSource = "ocr",
            OcrText = "Accept",
        };

        var line = VisionDebug.FormatHeartbeat(tick, hwndOk: true, capture: "WGC");
        Assert.Contains("aim=ocr", line);
        Assert.DoesNotContain("PrintWindow", line, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void Heartbeat_includes_trade_hold_user_and_pending_lobby()
    {
        var tick = new VisionTickResult
        {
            Scene = SceneKind.TradeWindow,
            AutoClick = "none",
            LastClickName = "trade_request_accept",
            LobbyModeSelected = false,
            TradeStartedSent = false,
            Username = "canc2087",
            TradeStartedHoldReason = "userid resolve failed",
            OcrText = "Trading canc2087 Accept Decline Offer",
        };

        var line = VisionDebug.FormatHeartbeat(tick, hwndOk: true, capture: "WGC");
        Assert.Contains("state=TradeWindow", line);
        Assert.Contains("autoClick=none", line);
        Assert.Contains("lobbyMode=pending", line);
        Assert.Contains("user=canc2087", line);
        Assert.Contains("tradeHold=userid resolve failed", line);
        Assert.Contains("capture=WGC", line);
        Assert.DoesNotContain("PrintWindow", line, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("ROBLOSECURITY", line, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void Ocr_preview_collapses_whitespace_and_caps_length()
    {
        var longText = string.Join(' ', Enumerable.Repeat("word", 40));
        var preview = VisionDebug.PreviewOcr("NEW\n  TRADE   REQUEST");
        Assert.Equal("NEW TRADE REQUEST", preview);
        Assert.Equal("(empty)", VisionDebug.PreviewOcr("   \n"));
        Assert.Equal(80, VisionDebug.PreviewOcr(longText).Length);
    }

    [Fact]
    public void Skip_and_retry_click_lines_match_lab_wording()
    {
        Assert.Equal(
            "[vision] skip click trade_request_accept (already clicked this scene)",
            VisionDebug.FormatSkipClick("trade_request_accept"));
        Assert.Equal(
            "[vision] retry click trade_request_accept",
            VisionDebug.FormatRetryClick("trade_request_accept"));
    }
}

public class VisionLoopDebugTests
{
    [Fact]
    public async Task TradeRequest_reports_click_then_debounce_skip_once()
    {
        var loop = CreateLoop();
        var request = Stamp(SceneKind.TradeRequest);

        var first = await loop.TickAsync(request);
        Assert.Equal("click", first.AutoClick);
        Assert.Equal("trade_request_accept", first.LastClickName);
        Assert.Null(first.SkippedAutoClick);

        var second = await loop.TickAsync(request);
        Assert.Equal("debounced", second.AutoClick);
        Assert.Equal("trade_request_accept", second.LastClickName);
        Assert.Equal("trade_request_accept", second.SkippedAutoClick);
        Assert.Empty(second.AutoClicks);

        var third = await loop.TickAsync(request);
        Assert.Equal("debounced", third.AutoClick);
        Assert.Null(third.SkippedAutoClick);
    }

    [Fact]
    public async Task TradeWindow_without_username_exposes_hold_reason()
    {
        var loop = CreateLoop();
        var tick = await loop.TickAsync(Stamp(SceneKind.TradeWindow));
        Assert.Equal(SceneKind.TradeWindow, tick.Scene);
        Assert.False(tick.TradeStartedSent);
        Assert.Equal("no username", tick.TradeStartedHoldReason);
        Assert.Equal("none", tick.AutoClick);
    }

    [Fact]
    public async Task TradeWindow_username_without_userid_exposes_resolve_failed()
    {
        var loop = new VisionLoop(
            "1",
            new UiLayout(),
            [],
            Path.GetTempPath(),
            new FixedOcr("canc2087"),
            new NoUserIds());
        var tick = await loop.TickAsync(Stamp(SceneKind.TradeWindow));
        Assert.Equal("userid resolve failed", tick.TradeStartedHoldReason);
        Assert.Equal("canc2087", tick.Username);
        Assert.False(tick.TradeStartedSent);
        Assert.Null(tick.UserId);
    }

    [Fact]
    public async Task Lobby_heartbeat_fields_track_startup()
    {
        var clock = new ManualTime();
        var loop = new VisionLoop(
            "1",
            new UiLayout(),
            [],
            Path.GetTempPath(),
            new FixedOcr("Modes Lobby"),
            new NoUserIds(),
            clock);
        var lobby = Stamp(SceneKind.Lobby);

        var first = await loop.TickAsync(lobby);
        Assert.Equal("click", first.AutoClick);
        Assert.Equal("server", first.LastClickName);
        Assert.False(first.LobbyModeSelected);
        Assert.Null(first.SkippedAutoClick);

        clock.Advance(TimeSpan.FromMilliseconds(LobbyModeStartup.LobbyClickDelayMs));
        var second = await loop.TickAsync(lobby);
        Assert.Equal("click", second.AutoClick);
        Assert.Equal("lobby_mode", second.LastClickName);
        Assert.True(second.LobbyModeSelected);

        var third = await loop.TickAsync(lobby);
        Assert.Equal("none", third.AutoClick);
        Assert.True(third.LobbyModeSelected);
        Assert.Equal("lobby_mode", third.LastClickName);
    }

    private static VisionLoop CreateLoop(TimeProvider? time = null) =>
        new("1", new UiLayout(), [], Path.GetTempPath(), new EmptyOcr(), new NoUserIds(), time);

    private static RgbImage Stamp(SceneKind kind) =>
        SceneClassifier.StampMarker(RgbImage.Solid(320, 180, 20, 20, 20), kind);

    private sealed class EmptyOcr : IOcrReader
    {
        public string Recognize(RgbImage image) => "";
    }

    private sealed class FixedOcr : IOcrReader
    {
        public FixedOcr(string text) => _text = text;

        private readonly string _text;

        public string Recognize(RgbImage image) => _text;
    }

    private sealed class NoUserIds : IUserIdResolver
    {
        public Task<string?> ResolveUserIdAsync(string username, CancellationToken cancellationToken = default) =>
            Task.FromResult<string?>(null);
    }

    private sealed class ManualTime : TimeProvider
    {
        public DateTimeOffset Utc { get; set; } = new(2026, 8, 19, 18, 0, 0, TimeSpan.Zero);

        public override DateTimeOffset GetUtcNow() => Utc;

        public void Advance(TimeSpan delta) => Utc += delta;
    }
}
