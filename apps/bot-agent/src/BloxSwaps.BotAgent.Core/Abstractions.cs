using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Core;

public interface IFrameSource
{
    RgbImage Capture();
}

public interface IOcrReader
{
    string Recognize(RgbImage image);

    /// <summary>
    /// Full-frame read. Default rebuilds text only — WinRT adapters must return word boxes.
    /// </summary>
    OcrFrameResult RecognizeFrame(RgbImage image) =>
        new() { Text = Recognize(image), Words = [] };
}

public interface IClicker
{
    void Click(NormalizedPoint point);

    void TypeText(string text);
}

public interface IBotTransport
{
    void Send(string json);
}

public interface IUserIdResolver
{
    Task<string?> ResolveUserIdAsync(string username, CancellationToken cancellationToken = default);
}

public sealed class BotSessionState
{
    public int? CurrentBotTradeId { get; set; }

    public bool TradeStartedSent { get; set; }

    public bool AcceptRequestedSent { get; set; }

    public bool DisconnectModalSent { get; set; }

    /// <summary>
    /// Last scene that already received a one-shot auto-click this visit. Null after leaving
    /// DeviceSelect / TradeRequest / Disconnect so a later re-entry clicks once again.
    /// </summary>
    public SceneKind? LastAutoClickedScene { get; set; }

    /// <summary>Last scene auto-click name (trade_request_accept, lobby_mode, …). Lab heartbeat.</summary>
    public string? LastAutoClickName { get; set; }

    public DateTimeOffset LastAutoClickAt { get; set; }

    /// <summary>Accept clicks this TradeRequest visit (retries every 2s while still classified).</summary>
    public int AutoClickCountThisVisit { get; set; }

    /// <summary>
    /// Server → Modes → Lobby was issued this process. Never reset; returning to lobby after a
    /// trade must not steal the cursor again.
    /// </summary>
    public bool LobbyModeSelected { get; set; }

    /// <summary>Server HUD was clicked; lobby-mode waits for the Settings panel, then aims on a later tick.</summary>
    public bool LobbyServerClicked { get; set; }

    /// <summary>Server HUD clicks this process (lobby-mode startup re-clicks up to MaxServerAttempts).</summary>
    public int LobbyServerAttempts { get; set; }

    public string? UserId { get; set; }

    public string? Username { get; set; }

    public IReadOnlyList<TradeItemDto> LastUserItems { get; set; } = [];

    public IReadOnlyList<TradeItemDto> LastBotItems { get; set; } = [];

    public IReadOnlyList<InventoryItemDto> BotInventoryBaseline { get; set; } = [];

    public IReadOnlyList<InventoryItemDto> LastBotInventory { get; set; } = [];

    public List<ObservedPlayerDto> ObservedPlayers { get; } = [];

    public SceneKind LastScene { get; set; } = SceneKind.Unknown;

    public OfferFillState? OfferFill { get; set; }

    public DateTimeOffset LastDisagreeDumpAt { get; set; }

    public void RememberPlayer(ObservedPlayerDto player)
    {
        if (player.UserId == 0 && string.IsNullOrWhiteSpace(player.Username))
            return;
        var existing = ObservedPlayers.FindIndex(p =>
            p.UserId == player.UserId ||
            string.Equals(p.Username, player.Username, StringComparison.OrdinalIgnoreCase));
        if (existing >= 0)
            ObservedPlayers[existing] = player;
        else
            ObservedPlayers.Add(player);
    }

    public void ResetTrade()
    {
        TradeStartedSent = false;
        AcceptRequestedSent = false;
        UserId = null;
        Username = null;
        LastUserItems = [];
        LastBotItems = [];
        OfferFill = null;
    }
}
