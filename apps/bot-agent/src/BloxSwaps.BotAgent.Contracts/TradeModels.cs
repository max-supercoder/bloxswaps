namespace BloxSwaps.BotAgent.Contracts;

public enum SceneKind
{
    Unknown,
    Loading,
    Lobby,
    DeviceSelect,
    TradeRequest,
    TradeWindow,
    Inventory,
    Disconnect,
}

public enum SlotSide
{
    User,
    Bot,
}

public sealed class TradeItemDto
{
    public string Name { get; set; } = "";

    public int Quantity { get; set; } = 1;

    public string Category { get; set; } = "";

    /// <summary>Optional ItemDetails id when Nest/catalog provides it. Image match still uses catalog hash.</summary>
    public string? ItemId { get; set; }
}

/// <summary>
/// ItemsMapSchema row: inGameName + type + quantity.
/// </summary>
public sealed class InventoryItemDto
{
    public string InGameName { get; set; } = "";

    public string Type { get; set; } = "";

    public int Quantity { get; set; }
}

public sealed class ObservedPlayerDto
{
    public string DisplayName { get; set; } = "";

    public string Username { get; set; } = "";

    public long UserId { get; set; }

    public bool IsLoaded { get; set; } = true;
}
