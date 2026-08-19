namespace BloxSwaps.BotAgent.Core.Vision;

/// <summary>
/// Tight UI crops for live NCC. Until this loader, the same PNGs were only used offline
/// to measure 0–1 points in <c>ui-layout.json</c>, then discarded at runtime.
/// </summary>
public sealed class ButtonTemplates
{
    public static ButtonTemplates Empty { get; } = new(null, null, null, null);

    public ButtonTemplates(
        RgbImage? tradeRequestAccept,
        RgbImage? tradeRequestDecline,
        RgbImage? lobbyMode,
        RgbImage? server)
    {
        TradeRequestAccept = tradeRequestAccept;
        TradeRequestDecline = tradeRequestDecline;
        LobbyMode = lobbyMode;
        Server = server;
    }

    public RgbImage? TradeRequestAccept { get; }

    public RgbImage? TradeRequestDecline { get; }

    public RgbImage? LobbyMode { get; }

    public RgbImage? Server { get; }

    public static ButtonTemplates Load(string? directory)
    {
        if (string.IsNullOrWhiteSpace(directory) || !Directory.Exists(directory))
            return Empty;
        return new ButtonTemplates(
            Try(directory, "trade-request-accept.png"),
            Try(directory, "trade-request-decline.png"),
            Try(directory, "lobby-mode.png"),
            Try(directory, "server.png"));
    }

    public static ButtonTemplates LoadFromFixtures(string? start = null)
    {
        try
        {
            var root = FixtureCatalog.FindFixturesRoot(start);
            var loaded = Load(Path.Combine(root, "templates"));
            if (loaded.TradeRequestAccept is not null || loaded.LobbyMode is not null)
                return loaded;
        }
        catch (DirectoryNotFoundException)
        {
            // published exe may only have output-dir copies
        }

        return Load(Path.Combine(AppContext.BaseDirectory, "fixtures", "templates"));
    }

    private static RgbImage? Try(string directory, string fileName)
    {
        var path = Path.Combine(directory, fileName);
        return File.Exists(path) ? RgbImage.LoadPng(path) : null;
    }
}
