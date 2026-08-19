using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Tests;

public class TemplateMatcherTests
{
    [Fact]
    public void Finds_a_pasted_accept_crop_in_the_right_strip()
    {
        var tmpl = Load("trade-request-accept.png");
        var frame = RgbImage.Solid(640, 360, 40, 44, 50);
        frame.Blit(tmpl, 500, 80);

        var hit = TemplateMatcher.Find(frame, tmpl, "trade_request_accept", TemplateMatcher.TradeRequestRight);
        Assert.NotNull(hit);
        Assert.True(hit!.Score >= TemplateMatcher.MinScore);
        Assert.InRange(hit.Box.X * frame.Width, 496, 504);
        Assert.InRange(hit.Box.Y * frame.Height, 76, 84);
    }

    [Fact]
    public void Misses_a_blank_frame()
    {
        var tmpl = Load("trade-request-accept.png");
        Assert.Null(TemplateMatcher.Find(
            RgbImage.Solid(640, 360, 40, 40, 40),
            tmpl,
            "trade_request_accept",
            TemplateMatcher.TradeRequestRight));
    }

    [Fact]
    public void Finds_accept_on_the_trade_request_fixture()
    {
        var root = FixtureCatalog.FindFixturesRoot();
        var frame = RgbImage.LoadPng(Path.Combine(root, "scenes", "trade-request", "frame.png"));
        var tmpl = Load("trade-request-accept.png");
        var hit = TemplateMatcher.Find(frame, tmpl, "trade_request_accept", TemplateMatcher.TradeRequestRight);
        Assert.NotNull(hit);
        Assert.True(hit!.Score >= TemplateMatcher.MinScore);
        Assert.True(hit.Box.X > 0.75);
        Assert.InRange(hit.Centroid.Y, 0.20, 0.45);
    }

    [Fact]
    public void LoadFromFixtures_reads_the_four_crops()
    {
        var templates = ButtonTemplates.LoadFromFixtures();
        Assert.NotNull(templates.TradeRequestAccept);
        Assert.NotNull(templates.TradeRequestDecline);
        Assert.NotNull(templates.LobbyMode);
        Assert.NotNull(templates.Server);
    }

    private static RgbImage Load(string fileName)
    {
        var path = Path.Combine(FixtureCatalog.FindFixturesRoot(), "templates", fileName);
        return RgbImage.LoadPng(path);
    }
}
