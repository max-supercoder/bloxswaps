namespace BloxSwaps.BotAgent.Contracts;

public sealed class NormalizedPoint
{
    public double X { get; set; }

    public double Y { get; set; }
}

public sealed class NormalizedRect
{
    public double X { get; set; }

    public double Y { get; set; }

    public double W { get; set; }

    public double H { get; set; }
}

public sealed class ClientSizePx
{
    public int Width { get; set; } = 1280;

    public int Height { get; set; } = 720;
}

/// <summary>
/// Client-relative click and crop map. Recalibrate from dumped frames after MM2 UI patches.
/// Values are 0–1 of the HWND client area, calibrated to a fixed 1280×720 (16:9) Player.
/// </summary>
public sealed class UiLayout
{
    /// <summary>Mandated Player client size. Resize to this on HWND attach; other aspect ratios are unsupported.</summary>
    public ClientSizePx ClientSize { get; set; } = new();

    /// <summary>Unused on Windows Player. Kept so older tests/config still deserialize.</summary>
    public NormalizedPoint DeviceSelectPc { get; set; } = new() { X = 0.62, Y = 0.55 };

    /// <summary>
    /// Right-sidebar request: green Accept, left of Decline, same row. Y moves with the
    /// packed player list. Live aim: compact OCR pill (x &gt; 0.75) → template crop → green/red
    /// cluster → tall OCR upper band → this fallback point.
    /// </summary>
    public NormalizedPoint TradeRequestAccept { get; set; } = new() { X = 0.897, Y = 0.255 };

    /// <summary>Right-sidebar request: red Decline, right of Accept. Not auto-clicked.</summary>
    public NormalizedPoint TradeRequestDecline { get; set; } = new() { X = 0.967, Y = 0.255 };

    /// <summary>Trade window right column, green Accept above Decline. Color-sample this / <see cref="AcceptRegion"/>; do not OCR Please wait vs Accept.</summary>
    public NormalizedPoint AcceptTrade { get; set; } = new() { X = 0.623, Y = 0.659 };

    /// <summary>~100×50 px box around Accept at 1280×720. Color for ready/cooldown; OCR only for ARE YOU SURE?</summary>
    public NormalizedRect AcceptRegion { get; set; } = new() { X = 0.584, Y = 0.624, W = 0.078, H = 0.069 };

    /// <summary>Same control as Accept after the first click; label becomes ARE YOU SURE?</summary>
    public NormalizedPoint ConfirmAccept { get; set; } = new() { X = 0.623, Y = 0.659 };

    /// <summary>Trade window right column, red Decline below Accept (same X).</summary>
    public NormalizedPoint DeclineTrade { get; set; } = new() { X = 0.623, Y = 0.732 };

    public NormalizedPoint CancelTrade { get; set; } = new() { X = 0.623, Y = 0.732 };

    /// <summary>Centered Claim (n/m) after a completed trade. No mapper action yet.</summary>
    public NormalizedPoint ClaimPopup { get; set; } = new() { X = 0.500, Y = 0.670 };

    /// <summary>Roblox Error 277 modal: Leave (left, outlined). Not auto-clicked.</summary>
    public NormalizedPoint DisconnectLeave { get; set; } = new() { X = 0.447, Y = 0.580 };

    /// <summary>Roblox Error 277 modal: Reconnect (right, solid white). Vision auto-clicks this.</summary>
    public NormalizedPoint DisconnectReconnect { get; set; } = new() { X = 0.549, Y = 0.580 };

    /// <summary>Lobby crate (INVENTORY), mid-left — not the bottom-left corner.</summary>
    public NormalizedPoint InventoryOpen { get; set; } = new() { X = 0.035, Y = 0.420 };

    /// <summary>Unused until a full-window crate-inventory close capture exists.</summary>
    public NormalizedPoint InventoryClose { get; set; } = new() { X = 0.85, Y = 0.12 };

    /// <summary>Search field on the trade-window left panel (Weapons/Pets row).</summary>
    public NormalizedPoint InventorySearch { get; set; } = new() { X = 0.414, Y = 0.418 };

    public NormalizedPoint InventoryFirstSlot { get; set; } = new() { X = 0.286, Y = 0.495 };

    /// <summary>Roblox chat icon (top-left). send_user_message still soft-fails.</summary>
    public NormalizedPoint ChatBar { get; set; } = new() { X = 0.075, Y = 0.038 };

    /// <summary>Unused. Lobby join OCR is not a product path; identity comes from <see cref="UsernameRegion"/>.</summary>
    public NormalizedRect JoinBanner { get; set; } = new() { X = 0.390, Y = 0.048, W = 0.230, H = 0.040 };

    /// <summary>Bottom-left HUD: Radio / Modes / Server. Scene-classify crop.</summary>
    public NormalizedRect LobbyHud { get; set; } = new() { X = 0.000, Y = 0.900, W = 0.180, H = 0.100 };

    /// <summary>Server Settings → Modes panel (Lobby). Scene + aim crop.</summary>
    public NormalizedRect LobbyModes { get; set; } = new() { X = 0.280, Y = 0.400, W = 0.320, H = 0.320 };

    /// <summary>Center lobby prompt (WAITING FOR YOUR TURN).</summary>
    public NormalizedRect LobbyPrompt { get; set; } = new() { X = 0.250, Y = 0.380, W = 0.500, H = 0.220 };

    /// <summary>Right-side lobby Trade Requests HUD. Not a trade-request sidebar.</summary>
    public NormalizedRect TradeRequestsHud { get; set; } = new() { X = 0.620, Y = 0.060, W = 0.360, H = 0.220 };

    /// <summary>Inbound request Accept/Decline strip.</summary>
    public NormalizedRect RequestSidebar { get; set; } = new() { X = 0.780, Y = 0.120, W = 0.220, H = 0.500 };

    /// <summary>Trade window panel (offers, Accept/Decline, username).</summary>
    public NormalizedRect TradePanel { get; set; } = new() { X = 0.480, Y = 0.280, W = 0.400, H = 0.550 };

    /// <summary>Centered Error 277 Leave / Reconnect modal.</summary>
    public NormalizedRect DisconnectModal { get; set; } = new() { X = 0.320, Y = 0.380, W = 0.360, H = 0.320 };

    /// <summary>Bottom-left HUD: Server (gear+wrench), right of Modes / Radio.</summary>
    public NormalizedPoint Server { get; set; } = new() { X = 0.066, Y = 0.979 };

    /// <summary>Server Settings → Modes row: Lobby (below Classic). Aimed after Server opens (OCR / template / this point).</summary>
    public NormalizedPoint LobbyMode { get; set; } = new() { X = 0.426, Y = 0.567 };

    /// <summary>(username) next to THEIR OFFER — not the top-of-screen HUD. Crop is right of the label.</summary>
    public NormalizedRect UsernameRegion { get; set; } = new() { X = 0.638, Y = 0.432, W = 0.145, H = 0.055 };

    /// <summary>Search field box on the trade-window left panel (placeholder SEARCH vs typed query).</summary>
    public NormalizedRect InventorySearchRegion { get; set; } = new() { X = 0.330, Y = 0.392, W = 0.160, H = 0.050 };

    /// <summary>THEIR OFFER: four slots in one row.</summary>
    public IReadOnlyList<NormalizedRect> UserSlots { get; set; } = OfferRow(0.485);

    /// <summary>YOUR OFFER: four slots in one row, above THEIR OFFER.</summary>
    public IReadOnlyList<NormalizedRect> BotSlots { get; set; } = OfferRow(0.320);

    /// <summary>Trade-window left item grid (Weapons/Pets/Search), not the lobby crate.</summary>
    public IReadOnlyList<NormalizedRect> InventoryGrid { get; set; } = DefaultInventoryGrid();

    public IReadOnlyList<NormalizedRect> SceneOcrRegions() =>
    [
        LobbyHud,
        LobbyModes,
        LobbyPrompt,
        TradeRequestsHud,
        RequestSidebar,
        TradePanel,
        DisconnectModal,
    ];

    private static NormalizedRect[] OfferRow(double y) =>
    [
        new() { X = 0.510, Y = y, W = 0.054, H = 0.100 },
        new() { X = 0.567, Y = y, W = 0.054, H = 0.100 },
        new() { X = 0.624, Y = y, W = 0.054, H = 0.100 },
        new() { X = 0.681, Y = y, W = 0.054, H = 0.100 },
    ];

    private static NormalizedRect[] DefaultInventoryGrid()
    {
        var cells = new List<NormalizedRect>(12);
        for (var row = 0; row < 3; row++)
        {
            for (var col = 0; col < 4; col++)
            {
                cells.Add(new NormalizedRect
                {
                    X = 0.258 + col * 0.058,
                    Y = 0.448 + row * 0.110,
                    W = 0.056,
                    H = 0.100,
                });
            }
        }

        return cells.ToArray();
    }
}
