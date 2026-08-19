namespace BloxSwaps.BotAgent.Contracts;

/// <summary>
/// Offline fixture folder layout. Each scene directory may contain a real MM2 PNG
/// or a tiny placeholder; <see cref="ExpectedJson"/> is always required.
/// </summary>
public sealed class FixtureExpectation
{
    public string Scene { get; set; } = "";

    public string? Username { get; set; }

    public string? UserId { get; set; }

    public IReadOnlyList<FixtureSlot> UserSlots { get; set; } = [];

    public IReadOnlyList<FixtureSlot> BotSlots { get; set; } = [];

    public IReadOnlyList<InventoryItemDto> Inventory { get; set; } = [];

    public bool IconOcrAgree { get; set; } = true;

    public string? Notes { get; set; }
}

public sealed class FixtureSlot
{
    public int Index { get; set; }

    public string? InGameName { get; set; }

    public string? OcrName { get; set; }

    public string Category { get; set; } = "Weapons";

    public int Quantity { get; set; } = 1;

    public bool Empty { get; set; }
}
