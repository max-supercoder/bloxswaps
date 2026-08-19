namespace BloxSwaps.BotAgent.Core.Sandbox;

/// <summary>
/// Isolated AppData tree for cache/logs. Session is an auth ticket, not a Chromium cookie DB.
/// </summary>
public sealed class SandboxLayout
{
    public SandboxLayout(string sandboxRoot)
    {
        if (string.IsNullOrWhiteSpace(sandboxRoot))
            throw new ArgumentException("Sandbox root is required.", nameof(sandboxRoot));

        Root = Path.GetFullPath(sandboxRoot);
        LocalAppData = Root;
        RobloxRoot = Path.Combine(LocalAppData, "Roblox");
        CookiesDb = Path.Combine(RobloxRoot, "Cookies");
        CefCookiesDb = Path.Combine(RobloxRoot, "CEF", "Cookies");
        VersionsJunction = Path.Combine(RobloxRoot, "Versions");
        ClientSettingsJunction = Path.Combine(RobloxRoot, "ClientSettings");
    }

    public string Root { get; }

    public string LocalAppData { get; }

    public string RobloxRoot { get; }

    public string CookiesDb { get; }

    public string CefCookiesDb { get; }

    public string VersionsJunction { get; }

    public string ClientSettingsJunction { get; }

    public static string HumanRobloxRoot() =>
        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Roblox");

    public bool IsolatesFromHumanInstall()
    {
        var human = Path.GetFullPath(HumanRobloxRoot());
        var ours = Path.GetFullPath(RobloxRoot);
        return !string.Equals(human, ours, StringComparison.OrdinalIgnoreCase);
    }

    public IReadOnlyList<string> CookieDatabaseCandidates() =>
        [CookiesDb, CefCookiesDb];
}

/// <summary>
/// Windows Player launch via one-time auth ticket. Not roblox:// and not a Chromium cookie DB.
/// </summary>
public static class RobloxLaunchUri
{
    public static string Build(string placeId, string linkCode, string authTicket)
    {
        if (string.IsNullOrWhiteSpace(placeId))
            throw new ArgumentException("placeId is required.", nameof(placeId));
        if (string.IsNullOrWhiteSpace(linkCode))
            throw new ArgumentException("linkCode is required.", nameof(linkCode));
        if (string.IsNullOrWhiteSpace(authTicket))
            throw new ArgumentException("authTicket is required.", nameof(authTicket));

        var launcher =
            "https://assetgame.roblox.com/game/PlaceLauncher.ashx?request=RequestGame"
            + "&placeId=" + Uri.EscapeDataString(placeId)
            + "&linkCode=" + Uri.EscapeDataString(linkCode);
        var launchTime = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
        return "roblox-player:1+launchmode:play+gameinfo:"
            + authTicket
            + "+launchtime:"
            + launchTime
            + "+placelauncherurl:"
            + Uri.EscapeDataString(launcher);
    }
}
