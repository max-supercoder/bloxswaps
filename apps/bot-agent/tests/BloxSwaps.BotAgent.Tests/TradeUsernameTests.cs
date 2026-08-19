using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Tests;

public class TradeUsernameTests
{
    [Theory]
    [InlineData("ER (canc2087)", "canc2087")]
    [InlineData("THEIR OFFER (canc2087)", "canc2087")]
    [InlineData("(canc2087)", "canc2087")]
    [InlineData("canc2087", "canc2087")]
    public void Parses_parenthesized_or_trailing_username(string raw, string expected)
    {
        Assert.Equal(expected, TradeUsername.Parse(raw));
    }

    [Theory]
    [InlineData("")]
    [InlineData("THEIR OFFER")]
    [InlineData("ER")]
    [InlineData("FER")]
    [InlineData("YOUR OFFER")]
    [InlineData("Accept Decline")]
    public void Does_not_invent_a_username_from_labels(string raw)
    {
        Assert.Null(TradeUsername.Parse(raw));
    }

    [Fact]
    public void Prefers_parenthesized_name_over_offer_fragments()
    {
        Assert.Equal("canc2087", TradeUsername.Parse("FER THEIR OFFER (canc2087) AC"));
    }

    [Fact]
    public async Task Vision_loop_uses_parenthesized_name_not_offer_fragment()
    {
        var loop = new VisionLoop(
            "1",
            new UiLayout(),
            [],
            Path.GetTempPath(),
            new FixedOcr("ER (canc2087)"),
            new MapUserIds());
        var tick = await loop.TickAsync(SceneClassifier.StampMarker(RgbImage.Solid(320, 180, 20, 20, 20), SceneKind.TradeWindow));
        Assert.Equal("canc2087", tick.Username);
        Assert.True(tick.TradeStartedSent);
        Assert.Null(tick.TradeStartedHoldReason);
        Assert.Contains("trade_started", string.Join('\n', tick.OutboundJson));
    }

    private sealed class FixedOcr(string text) : IOcrReader
    {
        public string Recognize(RgbImage image) => text;
    }

    private sealed class MapUserIds : IUserIdResolver
    {
        public Task<string?> ResolveUserIdAsync(string username, CancellationToken cancellationToken = default) =>
            Task.FromResult(username == "canc2087" ? "99" : (string?)null);
    }
}
