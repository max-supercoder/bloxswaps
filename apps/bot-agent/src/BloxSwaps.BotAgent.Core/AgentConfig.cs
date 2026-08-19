using BloxSwaps.BotAgent.Contracts;

namespace BloxSwaps.BotAgent.Core;

/// <summary>
/// Resolves agent config from env, then overlays Nest GET /internal/bots/:botId/bootstrap.
/// Cookie/place/link/wsUrl come from that JSON when Nest is up; env stubs remain for lab without Nest.
/// </summary>
public sealed class AgentConfig
{
    public const string DefaultWsUrl = "ws://127.0.0.1:3000/bot";

    public const string DefaultHttpOrigin = "http://127.0.0.1:3000";

    public BootstrapPayload Bootstrap { get; init; } = new();

    /// <summary>Resolved Nest bootstrap URL. Override with <c>BOT_BOOTSTRAP_URL</c>.</summary>
    public string BootstrapUrl { get; init; } = "";

    public string SandboxRoot { get; init; } = "";

    public string DebugFramesDir { get; init; } = "";

    public string? UiLayoutPath { get; init; }

    public string? CatalogPath { get; init; }

    public bool SkipLaunch { get; init; }

    /// <summary>
    /// Attach to a visible RobloxPlayerBeta HWND and skip AuthTicketClient.
    /// Auto-detect also attaches when such a window already exists.
    /// </summary>
    public bool AttachExisting { get; init; }

    /// <summary>Optional HTTP proxy so ticket mint uses the same Windscribe exit as Roblox Player.</summary>
    public string? RobloxProxy { get; init; }

    /// <summary>
    /// Prefer <c>apps/bot-agent/debug/frames</c> when the sln is on disk so lab overlays
    /// are not buried under bin/Debug.
    /// </summary>
    public static string DefaultDebugFramesDir()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        for (var i = 0; i < 8 && dir is not null; i++)
        {
            if (File.Exists(Path.Combine(dir.FullName, "BloxSwaps.BotAgent.sln")))
                return Path.Combine(dir.FullName, "debug", "frames");
            dir = dir.Parent;
        }

        return Path.Combine(AppContext.BaseDirectory, "debug", "frames");
    }

    public static string DefaultBootstrapUrl(string botId)
    {
        var id = string.IsNullOrWhiteSpace(botId) ? "unconfigured" : botId;
        return $"{DefaultHttpOrigin}/internal/bots/{Uri.EscapeDataString(id)}/bootstrap";
    }

    public string AuthTicketUrl
    {
        get
        {
            const string suffix = "/bootstrap";
            if (BootstrapUrl.EndsWith(suffix, StringComparison.OrdinalIgnoreCase))
                return BootstrapUrl[..^suffix.Length] + "/auth-ticket";
            return $"{DefaultHttpOrigin}/internal/bots/{Uri.EscapeDataString(Bootstrap.BotId)}/auth-ticket";
        }
    }

    public static AgentConfig FromEnvironment(IReadOnlyDictionary<string, string?> env)
    {
        string Read(string key, string fallback = "") =>
            env.TryGetValue(key, out var value) && !string.IsNullOrWhiteSpace(value) ? value! : fallback;

        bool Flag(string key) =>
            env.TryGetValue(key, out var value)
            && bool.TryParse(value, out var parsed)
            && parsed;

        var botId = Read("BOT_ID");
        var localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        var sandboxRoot = Read(
            "BOT_SANDBOX_ROOT",
            Path.Combine(localApp, "BloxSwaps", "bot-agent", string.IsNullOrEmpty(botId) ? "unconfigured" : botId));
        var debugDir = Read("BOT_DEBUG_FRAMES_DIR", DefaultDebugFramesDir());

        var proxy = FirstNonEmpty(Read("BOT_ROBLOX_PROXY"), Read("HTTPS_PROXY"));
        return new AgentConfig
        {
            Bootstrap = new BootstrapPayload
            {
                BotId = botId,
                AuthToken = Read("BOT_AUTH_TOKEN"),
                WsUrl = Read("BOT_WS_URL", DefaultWsUrl),
                Cookie = Read("ROBLOX_COOKIE"),
                PlaceId = Read("PLACE_ID"),
                LinkCode = Read("LINK_CODE"),
                JobId = string.IsNullOrWhiteSpace(Read("JOB_ID")) ? null : Read("JOB_ID"),
            },
            BootstrapUrl = Read("BOT_BOOTSTRAP_URL", DefaultBootstrapUrl(botId)),
            SandboxRoot = sandboxRoot,
            DebugFramesDir = debugDir,
            UiLayoutPath = string.IsNullOrWhiteSpace(Read("BOT_UI_LAYOUT")) ? null : Read("BOT_UI_LAYOUT"),
            CatalogPath = string.IsNullOrWhiteSpace(Read("BOT_CATALOG_PATH")) ? null : Read("BOT_CATALOG_PATH"),
            SkipLaunch = Flag("BOT_SKIP_LAUNCH"),
            AttachExisting = Flag("BOT_ATTACH_EXISTING"),
            RobloxProxy = string.IsNullOrWhiteSpace(proxy) ? null : proxy,
        };
    }

    public AgentConfig WithBootstrap(BootstrapPayload overlay)
    {
        var current = Bootstrap;
        return new AgentConfig
        {
            Bootstrap = new BootstrapPayload
            {
                BotId = FirstNonEmpty(overlay.BotId, current.BotId),
                AuthToken = FirstNonEmpty(overlay.AuthToken, current.AuthToken),
                WsUrl = FirstNonEmpty(overlay.WsUrl, current.WsUrl),
                Cookie = FirstNonEmpty(overlay.Cookie, current.Cookie),
                PlaceId = FirstNonEmpty(overlay.PlaceId, current.PlaceId),
                LinkCode = FirstNonEmpty(overlay.LinkCode, current.LinkCode),
                JobId = overlay.JobId ?? current.JobId,
                Catalog = overlay.Catalog.Count > 0 ? overlay.Catalog : current.Catalog,
            },
            BootstrapUrl = BootstrapUrl,
            SandboxRoot = SandboxRoot,
            DebugFramesDir = DebugFramesDir,
            UiLayoutPath = UiLayoutPath,
            CatalogPath = CatalogPath,
            SkipLaunch = SkipLaunch,
            AttachExisting = AttachExisting,
            RobloxProxy = RobloxProxy,
        };
    }

    public void ValidateForConnect()
    {
        if (string.IsNullOrWhiteSpace(Bootstrap.BotId))
            throw new InvalidOperationException("BOT_ID is required (Roblox user id string, same as Lua on_connect id).");
        if (string.IsNullOrWhiteSpace(Bootstrap.AuthToken))
            throw new InvalidOperationException("BOT_AUTH_TOKEN is required.");
        if (string.IsNullOrWhiteSpace(Bootstrap.WsUrl))
            throw new InvalidOperationException("BOT_WS_URL is required.");
    }

    public void ValidateForLaunch()
    {
        ValidateForConnect();
        if (SkipLaunch) return;
        if (string.IsNullOrWhiteSpace(Bootstrap.Cookie))
            throw new InvalidOperationException("ROBLOX_COOKIE or bootstrap cookie is required to mint an auth ticket.");
        if (string.IsNullOrWhiteSpace(Bootstrap.PlaceId))
            throw new InvalidOperationException("PLACE_ID or bootstrap placeId is required.");
        if (string.IsNullOrWhiteSpace(Bootstrap.LinkCode))
            throw new InvalidOperationException("LINK_CODE or bootstrap linkCode is required.");
    }

    private static string FirstNonEmpty(string primary, string fallback) =>
        string.IsNullOrWhiteSpace(primary) ? fallback : primary;
}
