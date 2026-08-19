using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Tests;

public class SceneAutoClickTests
{
    [Theory]
    [InlineData(SceneKind.TradeRequest)]
    [InlineData(SceneKind.Disconnect)]
    [InlineData(SceneKind.DeviceSelect)]
    public void Clicks_once_when_entering_a_debounced_scene(SceneKind scene)
    {
        Assert.True(SceneAutoClick.ShouldAutoClick(scene, lastClickedScene: null));
        Assert.False(SceneAutoClick.ShouldAutoClick(scene, lastClickedScene: scene));
    }

    [Theory]
    [InlineData(SceneKind.Lobby)]
    [InlineData(SceneKind.TradeWindow)]
    [InlineData(SceneKind.Inventory)]
    [InlineData(SceneKind.Loading)]
    [InlineData(SceneKind.Unknown)]
    public void Never_auto_clicks_idle_scenes(SceneKind scene)
    {
        Assert.False(SceneAutoClick.ShouldAutoClick(scene, lastClickedScene: null));
        Assert.False(SceneAutoClick.ShouldAutoClick(scene, lastClickedScene: SceneKind.TradeRequest));
    }

    [Fact]
    public void Clicks_again_after_leaving_then_reentering()
    {
        Assert.True(SceneAutoClick.ShouldAutoClick(SceneKind.TradeRequest, lastClickedScene: null));
        Assert.False(SceneAutoClick.ShouldAutoClick(SceneKind.Lobby, lastClickedScene: SceneKind.TradeRequest));
        Assert.True(SceneAutoClick.ShouldAutoClick(SceneKind.TradeRequest, lastClickedScene: null));
    }

    [Fact]
    public void Switching_debounced_scenes_clicks_the_new_one()
    {
        Assert.True(SceneAutoClick.ShouldAutoClick(SceneKind.Disconnect, lastClickedScene: SceneKind.TradeRequest));
    }

    [Fact]
    public void Trade_request_retries_every_two_seconds_while_still_on_the_scene()
    {
        var t0 = new DateTimeOffset(2026, 8, 19, 18, 0, 0, TimeSpan.Zero);
        Assert.False(SceneAutoClick.ShouldRetryTradeRequest(
            SceneKind.TradeRequest, SceneKind.TradeRequest, clicksThisVisit: 1, t0, t0.AddSeconds(1)));
        Assert.True(SceneAutoClick.ShouldRetryTradeRequest(
            SceneKind.TradeRequest, SceneKind.TradeRequest, clicksThisVisit: 1, t0, t0.AddSeconds(2)));
        Assert.True(SceneAutoClick.ShouldRetryTradeRequest(
            SceneKind.TradeRequest, SceneKind.TradeRequest, clicksThisVisit: 3, t0, t0.AddSeconds(4)));
        Assert.False(SceneAutoClick.ShouldRetryTradeRequest(
            SceneKind.Disconnect, SceneKind.Disconnect, clicksThisVisit: 1, t0, t0.AddSeconds(5)));
    }

    [Fact]
    public void Lobby_mode_startup_is_once_per_lifetime_and_lobby_only()
    {
        Assert.True(LobbyModeStartup.ShouldSelect(SceneKind.Lobby, alreadySelected: false));
        Assert.False(LobbyModeStartup.ShouldSelect(SceneKind.Lobby, alreadySelected: true));
        Assert.False(LobbyModeStartup.ShouldSelect(SceneKind.TradeRequest, alreadySelected: false));
        Assert.False(LobbyModeStartup.ShouldSelect(SceneKind.TradeWindow, alreadySelected: false));
        Assert.False(LobbyModeStartup.ShouldSelect(SceneKind.Inventory, alreadySelected: false));
        Assert.True(LobbyModeStartup.ShouldClickServer(SceneKind.Lobby, alreadySelected: false, serverClicked: false));
        Assert.False(LobbyModeStartup.ShouldClickServer(SceneKind.Lobby, alreadySelected: false, serverClicked: true));
        var t0 = new DateTimeOffset(2026, 8, 19, 18, 0, 0, TimeSpan.Zero);
        Assert.False(LobbyModeStartup.ShouldClickLobbyMode(
            SceneKind.Lobby, false, true, t0, t0.AddMilliseconds(400)));
        Assert.True(LobbyModeStartup.ShouldClickLobbyMode(
            SceneKind.Lobby, false, true, t0, t0.AddMilliseconds(450)));
    }
}

public class VisionLoopAutoClickTests
{
    [Fact]
    public async Task TradeRequest_clicks_accept_once_per_visit_at_sidebar_point()
    {
        var clock = new ManualTime();
        var loop = CreateLoop(clock);
        var request = Stamp(SceneKind.TradeRequest);
        var lobby = Stamp(SceneKind.Lobby);

        var first = await loop.TickAsync(request);
        var click = Assert.Single(first.AutoClicks);
        Assert.Equal("trade_request_accept", click.Name);
        Assert.Equal(0.897, click.Point.X);
        Assert.Equal(0.255, click.Point.Y);

        var second = await loop.TickAsync(request);
        Assert.Empty(second.AutoClicks);

        var idle = await loop.TickAsync(lobby);
        Assert.Equal("server", Assert.Single(idle.AutoClicks).Name);
        clock.Advance(TimeSpan.FromMilliseconds(LobbyModeStartup.LobbyClickDelayMs));
        var mode = await loop.TickAsync(lobby);
        Assert.Equal("lobby_mode", Assert.Single(mode.AutoClicks).Name);
        Assert.Empty((await loop.TickAsync(lobby)).AutoClicks);

        var reenter = await loop.TickAsync(request);
        Assert.Equal("trade_request_accept", Assert.Single(reenter.AutoClicks).Name);
    }

    [Fact]
    public async Task Disconnect_clicks_reconnect_once_per_visit()
    {
        var loop = CreateLoop();
        var disconnect = Stamp(SceneKind.Disconnect);

        var first = await loop.TickAsync(disconnect);
        var click = Assert.Single(first.AutoClicks);
        Assert.Equal("disconnect_reconnect", click.Name);
        Assert.Equal(0.549, click.Point.X);
        Assert.Equal(0.580, click.Point.Y);
        Assert.Contains(first.OutboundJson, json => json.Contains("\"type\":\"disconnect_modal\"", StringComparison.Ordinal));

        var second = await loop.TickAsync(disconnect);
        Assert.Empty(second.AutoClicks);
        Assert.Empty(second.OutboundJson);
    }

    [Fact]
    public async Task DeviceSelect_clicks_pc_once_per_visit()
    {
        var loop = CreateLoop();
        var device = Stamp(SceneKind.DeviceSelect);

        Assert.Equal("device_select_pc", Assert.Single((await loop.TickAsync(device)).AutoClicks).Name);
        Assert.Empty((await loop.TickAsync(device)).AutoClicks);
    }

    [Fact]
    public async Task Lobby_startup_clicks_server_then_lobby_mode_once()
    {
        var clock = new ManualTime();
        var loop = CreateLoop(clock);
        var lobby = Stamp(SceneKind.Lobby);

        var first = await loop.TickAsync(lobby);
        Assert.Equal("server", Assert.Single(first.AutoClicks).Name);
        Assert.Equal(0.066, first.AutoClicks[0].Point.X);
        Assert.Equal(0.979, first.AutoClicks[0].Point.Y);
        Assert.False(first.LobbyModeSelected);

        clock.Advance(TimeSpan.FromMilliseconds(LobbyModeStartup.LobbyClickDelayMs));
        var second = await loop.TickAsync(lobby);
        Assert.Equal("lobby_mode", Assert.Single(second.AutoClicks).Name);
        Assert.Equal(0.426, second.AutoClicks[0].Point.X);
        Assert.Equal(0.567, second.AutoClicks[0].Point.Y);
        Assert.True(second.LobbyModeSelected);

        Assert.Empty((await loop.TickAsync(lobby)).AutoClicks);
    }

    [Fact]
    public async Task Lobby_mode_does_not_click_again_after_a_trade()
    {
        var clock = new ManualTime();
        var loop = CreateLoop(clock);
        var lobby = Stamp(SceneKind.Lobby);
        var trade = Stamp(SceneKind.TradeWindow);

        Assert.Equal("server", Assert.Single((await loop.TickAsync(lobby)).AutoClicks).Name);
        clock.Advance(TimeSpan.FromMilliseconds(LobbyModeStartup.LobbyClickDelayMs));
        Assert.Equal("lobby_mode", Assert.Single((await loop.TickAsync(lobby)).AutoClicks).Name);
        Assert.Empty((await loop.TickAsync(trade)).AutoClicks);
        Assert.Empty((await loop.TickAsync(lobby)).AutoClicks);
    }

    [Fact]
    public async Task Lobby_mode_uses_ocr_word_after_server_menu_delay()
    {
        var clock = new ManualTime();
        var ocr = new WordsOcr(
            "Server Lobby",
            [
                new OcrWordBox
                {
                    Text = "Lobby",
                    Box = new NormalizedRect { X = 0.375, Y = 0.4375, W = 0.25, H = 0.125 },
                },
            ]);
        var loop = new VisionLoop("1", new UiLayout(), [], Path.GetTempPath(), ocr, new NoUserIds(), clock);
        var lobby = Stamp(SceneKind.Lobby);

        Assert.Equal("server", Assert.Single((await loop.TickAsync(lobby)).AutoClicks).Name);
        clock.Advance(TimeSpan.FromMilliseconds(LobbyModeStartup.LobbyClickDelayMs));
        var tick = await loop.TickAsync(lobby);
        var click = Assert.Single(tick.AutoClicks);
        Assert.Equal("lobby_mode", click.Name);
        Assert.Equal("ocr", tick.AimSource);
        Assert.InRange(click.Point.X, 0.43, 0.45);
        Assert.InRange(click.Point.Y, 0.55, 0.57);
    }

    [Fact]
    public async Task TradeRequest_does_not_click_lobby_mode()
    {
        var loop = CreateLoop();
        var request = Stamp(SceneKind.TradeRequest);
        var click = Assert.Single((await loop.TickAsync(request)).AutoClicks);
        Assert.Equal("trade_request_accept", click.Name);
    }

    [Fact]
    public async Task Sidebar_ocr_word_box_beats_cluster_and_layout()
    {
        var ocr = new WordsOcr(
            "NEW TRADE REQUEST FROM canc2087 Accept Decline",
            [
                new OcrWordBox
                {
                    Text = "Accept",
                    Box = new NormalizedRect { X = 0.364, Y = 0.12, W = 0.273, H = 0.06 },
                },
            ]);
        var loop = new VisionLoop("1", new UiLayout(), [], Path.GetTempPath(), ocr, new NoUserIds());
        var frame = RgbImage.Solid(1920, 1009, 40, 44, 50);
        frame.FillRect(1657, 400, 131, 37, 32, 158, 18);
        frame.FillRect(1795, 403, 125, 31, 180, 45, 40);
        var stamped = SceneClassifier.StampMarker(frame, SceneKind.TradeRequest);

        var tick = await loop.TickAsync(stamped);
        var click = Assert.Single(tick.AutoClicks);
        Assert.Equal("trade_request_accept", click.Name);
        Assert.Equal("ocr", tick.AimSource);
        Assert.InRange(click.Point.X, 0.88, 0.90);
        Assert.InRange(click.Point.Y, 0.19, 0.20);
        Assert.NotNull(tick.OcrBox);
    }

    [Fact]
    public async Task Sidebar_ocr_without_marker_clicks_accept_once()
    {
        var loop = new VisionLoop(
            "1",
            new UiLayout(),
            [],
            Path.GetTempPath(),
            new FixedOcr("NEW TRADE\nREQUEST FROM:\ncanc2087\nAccept\nDecline"),
            new NoUserIds());
        var frame = RgbImage.Solid(320, 180, 80, 80, 80);

        var first = await loop.TickAsync(frame);
        Assert.Equal(SceneKind.TradeRequest, first.Scene);
        Assert.Equal("trade_request_accept", Assert.Single(first.AutoClicks).Name);
        Assert.Equal(0.897, first.AutoClicks[0].Point.X);
        Assert.Equal(0.255, first.AutoClicks[0].Point.Y);

        Assert.Empty((await loop.TickAsync(frame)).AutoClicks);
    }

    private static VisionLoop CreateLoop(TimeProvider? time = null) =>
        new("1", new UiLayout(), [], Path.GetTempPath(), new FixedOcr("Modes Lobby"), new NoUserIds(), time);

    private static RgbImage Stamp(SceneKind kind) =>
        SceneClassifier.StampMarker(RgbImage.Solid(320, 180, 20, 20, 20), kind);

    private sealed class FixedOcr : IOcrReader
    {
        public FixedOcr(string text) => _text = text;

        private readonly string _text;

        public string Recognize(RgbImage image) => _text;
    }

    private sealed class WordsOcr : IOcrReader
    {
        public WordsOcr(string text, IReadOnlyList<OcrWordBox> words)
        {
            _text = text;
            _words = words;
        }

        private readonly string _text;
        private readonly IReadOnlyList<OcrWordBox> _words;

        public string Recognize(RgbImage image) => _text;

        public OcrFrameResult RecognizeFrame(RgbImage image) =>
            new() { Text = _text, Words = _words };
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

    private sealed class NoUserIds : IUserIdResolver
    {
        public Task<string?> ResolveUserIdAsync(string username, CancellationToken cancellationToken = default) =>
            Task.FromResult<string?>(null);
    }
}
