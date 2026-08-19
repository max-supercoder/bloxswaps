namespace BloxSwaps.BotAgent.Contracts;

/// <summary>
/// Nest GET /internal/bots/:botId/bootstrap JSON. Env stubs fill the same shape when Nest is down.
/// </summary>
public sealed class BootstrapPayload
{
    /// <summary>Roblox user id string; Lua sends this as both <c>id</c> and <c>botId</c>.</summary>
    public string BotId { get; set; } = "";

    public string AuthToken { get; set; } = "";

    /// <summary>WebSocket URL including path, e.g. <c>ws://127.0.0.1:3000/bot</c>.</summary>
    public string WsUrl { get; set; } = "";

    /// <summary>.ROBLOSECURITY cookie. Never commit this.</summary>
    public string Cookie { get; set; } = "";

    public string PlaceId { get; set; } = "";

    public string LinkCode { get; set; } = "";

    /// <summary>Optional Roblox JobId. Windows vision cannot read this from Lua.</summary>
    public string? JobId { get; set; }

    /// <summary>Catalog used to hash-match trade slots against ItemDetails.image.</summary>
    public IReadOnlyList<CatalogItem> Catalog { get; set; } = [];
}

public sealed class CatalogItem
{
    /// <summary>ItemDetails id (cuid). Optional for drop-in PNGs named by in-game name.</summary>
    public string? Id { get; set; }

    public string InGameName { get; set; } = "";

    public string DisplayName { get; set; } = "";

    public string Type { get; set; } = "";

    /// <summary>URL or local path of ItemDetails.image.</summary>
    public string Image { get; set; } = "";
}
