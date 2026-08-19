using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Tests;

public class TradeRequestButtonsTests
{
    [Fact]
    public void Locates_accept_left_of_decline_on_fixture_1080p_sidebar()
    {
        var root = FixtureCatalog.FindFixturesRoot();
        var frame = RgbImage.LoadPng(Path.Combine(root, "scenes", "trade-request", "frame.png"));
        Assert.True(TradeRequestButtons.TryLocate(frame, out var accept, out var decline));
        Assert.InRange(accept.X, 0.885, 0.905);
        Assert.InRange(accept.Y, 0.350, 0.380);
        Assert.InRange(decline.X, 0.950, 0.975);
        Assert.InRange(Math.Abs(accept.Y - decline.Y), 0, 0.01);
        Assert.True(accept.X < decline.X);
    }

    [Fact]
    public void Locates_a_higher_sidebar_when_the_player_list_is_short()
    {
        var frame = PaintSidebarButtons(1920, 1009, acceptX: 1657, acceptY: 240, declineX: 1795, declineY: 243);
        Assert.True(TradeRequestButtons.TryLocate(frame, out var accept, out var decline));
        Assert.InRange(accept.X, 0.890, 0.905);
        Assert.InRange(accept.Y, 0.248, 0.265);
        Assert.InRange(decline.X, 0.955, 0.980);
        Assert.True(accept.X < decline.X);
    }

    [Fact]
    public void Returns_false_on_a_blank_frame()
    {
        Assert.False(TradeRequestButtons.TryLocate(RgbImage.Solid(320, 180, 40, 40, 40), out _, out _));
    }

    private static RgbImage PaintSidebarButtons(int width, int height, int acceptX, int acceptY, int declineX, int declineY)
    {
        var frame = RgbImage.Solid(width, height, 40, 44, 50);
        frame.FillRect(acceptX, acceptY, 131, 37, 32, 158, 18);
        frame.FillRect(declineX, declineY, 125, 31, 180, 45, 40);
        return frame;
    }
}

public class ButtonAimTradeRequestTests
{
    [Fact]
    public void Fixture_accept_click_stays_on_the_green_button()
    {
        var root = FixtureCatalog.FindFixturesRoot();
        var frame = RgbImage.LoadPng(Path.Combine(root, "scenes", "trade-request", "frame.png"));
        Assert.True(TradeRequestButtons.TryLocate(frame, out var accept, out _));

        var aim = ButtonAim.TradeRequestAccept([], frame, ButtonTemplates.Empty, new UiLayout().TradeRequestAccept);

        Assert.Equal("cluster", aim.Source);
        Assert.InRange(aim.Point.X, accept.X - 0.01, accept.X + 0.01);
        Assert.InRange(aim.Point.Y, accept.Y - ButtonAim.ClusterAimLift - 0.006, accept.Y - ButtonAim.ClusterAimLift + 0.006);
        Assert.True(aim.Point.Y < accept.Y);
        Assert.True(aim.Point.Y < new UiLayout().InventoryFirstSlot.Y);
        Assert.True(aim.Point.X > 0.85);
    }

    [Fact]
    public void Compact_ocr_pill_aims_slightly_above_centroid()
    {
        var compact = new OcrWordBox
        {
            Text = "Accept",
            Box = new NormalizedRect { X = 0.86, Y = 0.34, W = 0.07, H = 0.04 },
        };
        var centroidY = compact.Box.Y + compact.Box.H * 0.5;
        var layout = new UiLayout();
        var aim = ButtonAim.TradeRequestAccept(
            [compact],
            RgbImage.Solid(640, 360, 40, 44, 50),
            ButtonTemplates.Empty,
            layout.TradeRequestAccept);

        Assert.Equal("ocr", aim.Source);
        Assert.True(aim.Point.Y < centroidY);
        Assert.True(aim.Point.Y > compact.Box.Y);
        Assert.InRange(
            aim.Point.Y,
            compact.Box.Y + compact.Box.H * 0.28,
            compact.Box.Y + compact.Box.H * 0.44);
        Assert.True(aim.Point.Y < layout.InventoryFirstSlot.Y);
        Assert.True(aim.Point.Y < 0.40);
    }

    [Fact]
    public void Tall_ocr_card_does_not_pull_click_into_inventory()
    {
        var root = FixtureCatalog.FindFixturesRoot();
        var frame = RgbImage.LoadPng(Path.Combine(root, "scenes", "trade-request", "frame.png"));
        Assert.True(TradeRequestButtons.TryLocate(frame, out var accept, out _));

        var layout = new UiLayout();
        var tallCard = new OcrWordBox
        {
            Text = "Accept",
            Box = new NormalizedRect { X = 0.80, Y = 0.30, W = 0.18, H = 0.28 },
        };
        Assert.True(tallCard.Centroid.Y > accept.Y + 0.04);
        Assert.InRange(tallCard.Centroid.Y, 0.42, 0.48);

        var aim = ButtonAim.TradeRequestAccept([tallCard], frame, ButtonTemplates.Empty, layout.TradeRequestAccept);

        Assert.NotEqual("ocr", aim.Source);
        Assert.InRange(aim.Point.Y, accept.Y - ButtonAim.ClusterAimLift - 0.008, accept.Y - 0.002);
        Assert.True(aim.Point.Y < 0.40);
        Assert.True(aim.Point.Y < layout.InventoryFirstSlot.Y);
        Assert.True(Math.Abs(aim.Point.X - layout.InventoryOpen.X) > 0.5);
        Assert.True(aim.Point.X > 0.85);
    }

    [Fact]
    public void Tall_ocr_without_cluster_clicks_the_upper_button_band()
    {
        var tallCard = new OcrWordBox
        {
            Text = "Accept",
            Box = new NormalizedRect { X = 0.82, Y = 0.30, W = 0.12, H = 0.28 },
        };
        var layout = new UiLayout();
        var aim = ButtonAim.TradeRequestAccept(
            [tallCard],
            RgbImage.Solid(640, 360, 40, 44, 50),
            ButtonTemplates.Empty,
            layout.TradeRequestAccept);

        Assert.Equal("ocr", aim.Source);
        Assert.InRange(aim.Point.X, 0.87, 0.89);
        Assert.True(aim.Point.Y < 0.36);
        Assert.True(aim.Point.Y >= tallCard.Box.Y);
        Assert.True(aim.Point.Y < tallCard.Centroid.Y - 0.06);
        Assert.True(aim.Point.Y < layout.InventoryFirstSlot.Y);
    }
}

public class TradeRequestRetryTests
{
    [Fact]
    public void Retry_line_matches_lab_format()
    {
        Assert.Equal(
            "[vision] retry click trade_request_accept",
            VisionDebug.FormatRetryClick("trade_request_accept"));
    }

    [Fact]
    public async Task Retries_accept_every_two_seconds_while_request_stays()
    {
        var clock = new ManualTime();
        var loop = CreateLoop(clock);
        var request = SceneClassifier.StampMarker(RgbImage.Solid(320, 180, 20, 20, 20), SceneKind.TradeRequest);

        var first = await loop.TickAsync(request);
        Assert.Equal("click", first.AutoClick);
        Assert.Equal("trade_request_accept", Assert.Single(first.AutoClicks).Name);
        Assert.Null(first.RetryAutoClick);

        clock.Advance(TimeSpan.FromMilliseconds(500));
        var early = await loop.TickAsync(request);
        Assert.Empty(early.AutoClicks);
        Assert.Equal("debounced", early.AutoClick);
        Assert.Null(early.RetryAutoClick);

        clock.Advance(TimeSpan.FromMilliseconds(1600));
        var retry = await loop.TickAsync(request);
        Assert.Equal("click", retry.AutoClick);
        Assert.Equal("trade_request_accept", Assert.Single(retry.AutoClicks).Name);
        Assert.Equal("trade_request_accept", retry.RetryAutoClick);

        clock.Advance(TimeSpan.FromSeconds(2));
        var retry2 = await loop.TickAsync(request);
        Assert.Equal("trade_request_accept", Assert.Single(retry2.AutoClicks).Name);
        Assert.Equal("trade_request_accept", retry2.RetryAutoClick);

        clock.Advance(TimeSpan.FromSeconds(2));
        var retry3 = await loop.TickAsync(request);
        Assert.Equal("click", retry3.AutoClick);
        Assert.Equal("trade_request_accept", Assert.Single(retry3.AutoClicks).Name);
        Assert.Equal("trade_request_accept", retry3.RetryAutoClick);

        clock.Advance(TimeSpan.FromMilliseconds(500));
        var waiting = await loop.TickAsync(request);
        Assert.Empty(waiting.AutoClicks);
        Assert.Equal("debounced", waiting.AutoClick);
    }

    [Fact]
    public async Task Disconnect_does_not_retry_after_two_seconds()
    {
        var clock = new ManualTime();
        var loop = CreateLoop(clock);
        var disconnect = SceneClassifier.StampMarker(RgbImage.Solid(320, 180, 20, 20, 20), SceneKind.Disconnect);

        Assert.Equal("disconnect_reconnect", Assert.Single((await loop.TickAsync(disconnect)).AutoClicks).Name);
        clock.Advance(TimeSpan.FromSeconds(5));
        Assert.Empty((await loop.TickAsync(disconnect)).AutoClicks);
    }

    [Fact]
    public async Task Uses_located_sidebar_point_instead_of_stale_layout()
    {
        var loop = CreateLoop(TimeProvider.System);
        var frame = RgbImage.Solid(1920, 1009, 40, 44, 50);
        frame.FillRect(1657, 240, 131, 37, 32, 158, 18);
        frame.FillRect(1795, 243, 125, 31, 180, 45, 40);
        var stamped = SceneClassifier.StampMarker(frame, SceneKind.TradeRequest);

        var click = Assert.Single((await loop.TickAsync(stamped)).AutoClicks);
        Assert.Equal("trade_request_accept", click.Name);
        Assert.InRange(click.Point.X, 0.890, 0.905);
        Assert.InRange(click.Point.Y, 0.238, 0.258);
    }

    [Fact]
    public async Task Template_match_beats_cluster_when_ocr_has_no_word_box()
    {
        var tmpl = RgbImage.LoadPng(Path.Combine(FixtureCatalog.FindFixturesRoot(), "templates", "trade-request-accept.png"));
        var templates = new ButtonTemplates(tmpl, null, null, null);
        var loop = new VisionLoop("1", new UiLayout(), [], Path.GetTempPath(), new EmptyOcr(), new NoUserIds(), templates: templates);
        var frame = RgbImage.Solid(1920, 1009, 40, 44, 50);
        frame.Blit(tmpl, 1540, 200);
        frame.FillRect(1657, 500, 131, 37, 32, 158, 18);
        frame.FillRect(1795, 503, 125, 31, 180, 45, 40);
        var stamped = SceneClassifier.StampMarker(frame, SceneKind.TradeRequest);

        var tick = await loop.TickAsync(stamped);
        var click = Assert.Single(tick.AutoClicks);
        Assert.Equal("template", tick.AimSource);
        Assert.InRange(click.Point.X, 0.80, 0.86);
        Assert.InRange(click.Point.Y, 0.190, 0.235);
        Assert.NotNull(tick.TemplateBox);
    }

    private static VisionLoop CreateLoop(TimeProvider time) =>
        new("1", new UiLayout(), [], Path.GetTempPath(), new EmptyOcr(), new NoUserIds(), time);

    private sealed class EmptyOcr : IOcrReader
    {
        public string Recognize(RgbImage image) => "";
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
