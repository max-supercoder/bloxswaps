using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Tests;

public class LobbyJoinVisionLoopTests
{
    public const string FullLobbyJoinText =
        "WAITING FOR YOUR TURN\n" +
        "canc2087 joined you\n" +
        "Your friend canc2087 has joined the experience.\n" +
        "Trade Requests: ON\n" +
        "Click on a player to trade";

    [Fact]
    public void Join_banner_with_trade_requests_on_is_lobby_not_trade_request()
    {
        var unmarked = RgbImage.Solid(320, 180, 80, 80, 80);
        Assert.Equal(SceneKind.Lobby, SceneClassifier.Classify(unmarked, FullLobbyJoinText));
        Assert.NotEqual(
            SceneKind.TradeRequest,
            SceneClassifier.Classify(unmarked, FullLobbyJoinText));
    }

    [Fact]
    public async Task Does_not_emit_player_joined_from_lobby_ocr()
    {
        var loop = new VisionLoop(
            "1",
            new UiLayout(),
            [],
            Path.GetTempPath(),
            new FixedOcr(FullLobbyJoinText),
            new MapUserIds(new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
            {
                ["canc2087"] = "999",
            }));
        var lobby = Stamp(SceneKind.Lobby);

        var first = await loop.TickAsync(lobby);
        Assert.Equal(SceneKind.Lobby, first.Scene);
        Assert.DoesNotContain(first.OutboundJson, j => j.Contains("player_joined", StringComparison.Ordinal));
        Assert.Empty(loop.State.ObservedPlayers);
        Assert.DoesNotContain(first.AutoClicks, c => c.Name.Contains("trade", StringComparison.OrdinalIgnoreCase));

        var second = await loop.TickAsync(lobby);
        Assert.DoesNotContain(second.OutboundJson, j => j.Contains("player_joined", StringComparison.Ordinal));
    }

    private static RgbImage Stamp(SceneKind kind) =>
        SceneClassifier.StampMarker(RgbImage.Solid(320, 180, 20, 20, 20), kind);

    private sealed class FixedOcr : IOcrReader
    {
        public FixedOcr(string text) => _text = text;

        private readonly string _text;

        public string Recognize(RgbImage image) => _text;
    }

    private sealed class MapUserIds : IUserIdResolver
    {
        public MapUserIds(IReadOnlyDictionary<string, string> map) => _map = map;

        private readonly IReadOnlyDictionary<string, string> _map;

        public Task<string?> ResolveUserIdAsync(string username, CancellationToken cancellationToken = default) =>
            Task.FromResult(_map.TryGetValue(username, out var id) ? id : null);
    }
}
