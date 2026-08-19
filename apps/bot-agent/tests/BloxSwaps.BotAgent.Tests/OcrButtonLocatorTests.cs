using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Tests;

public class OcrButtonLocatorTests
{
    [Fact]
    public void Find_accept_uses_right_strip_centroid()
    {
        var words = new[]
        {
            Word("Accept", 0.40, 0.50, 0.08, 0.04),
            Word("Acce t", 0.88, 0.22, 0.06, 0.03),
            Word("Decline", 0.95, 0.22, 0.06, 0.03),
        };

        var hit = OcrButtonLocator.Find(words, "accept", minX: OcrButtonLocator.TradeRequestMinX);
        Assert.NotNull(hit);
        Assert.InRange(hit!.X, 0.90, 0.92);
        Assert.InRange(hit.Y, 0.23, 0.24);
    }

    [Fact]
    public void Find_ignores_trade_requests_toggle()
    {
        var words = new[]
        {
            Word("Trade", 0.82, 0.40, 0.05, 0.03),
            Word("Requests", 0.88, 0.40, 0.08, 0.03),
            Word("ON", 0.95, 0.40, 0.03, 0.03),
        };

        Assert.Null(OcrButtonLocator.Find(words, "accept", minX: 0.75));
    }

    [Fact]
    public void Fuzzy_acce_and_accet_match_accept()
    {
        Assert.True(OcrButtonLocator.Score("acce", "accept") > 0);
        Assert.True(OcrButtonLocator.Score("Acce t", "accept") > 0);
        Assert.True(OcrButtonLocator.Score("DECL", "decline") > 0);
        Assert.Equal(0, OcrButtonLocator.Score("Requests", "accept"));
        Assert.Equal(0, OcrButtonLocator.Score("ON", "accept"));
    }

    [Fact]
    public void Find_lobby_prefers_modes_grid_over_unrelated_hit()
    {
        var prefer = new NormalizedPoint { X = 0.426, Y = 0.567 };
        var words = new[]
        {
            Word("Lobby", 0.30, 0.45, 0.08, 0.04),
            Word("Lobby", 0.42, 0.56, 0.08, 0.04),
        };

        var hit = OcrButtonLocator.Find(words, "lobby", minX: 0.25, maxX: 0.70, minY: 0.35, maxY: 0.80, preferNear: prefer);
        Assert.NotNull(hit);
        Assert.InRange(hit!.X, 0.45, 0.47);
        Assert.InRange(hit.Y, 0.57, 0.59);
    }

    [Fact]
    public void Find_server_in_bottom_left()
    {
        var words = new[]
        {
            Word("Server", 0.06, 0.97, 0.04, 0.03),
            Word("Server", 0.50, 0.50, 0.06, 0.03),
        };

        var hit = OcrButtonLocator.Find(words, "server", minX: 0, maxX: 0.20, minY: 0.88);
        Assert.NotNull(hit);
        Assert.InRange(hit!.X, 0.07, 0.09);
    }

    private static OcrWordBox Word(string text, double x, double y, double w, double h) =>
        new()
        {
            Text = text,
            Box = new NormalizedRect { X = x, Y = y, W = w, H = h },
        };
}
