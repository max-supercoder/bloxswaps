using BloxSwaps.BotAgent.Contracts;

namespace BloxSwaps.BotAgent.Core;

/// <summary>
/// Lab-only vision lines. Heartbeat is ~2s at a 250ms tick; not cookies, not tickets.
/// </summary>
public static class VisionDebug
{
    public const int HeartbeatEveryTicks = 8;

    public const int OcrPreviewChars = 80;

    public static bool ShouldHeartbeat(int tickIndex) =>
        tickIndex >= 0 && tickIndex % HeartbeatEveryTicks == 0;

    public static string PreviewOcr(string ocr, int maxChars = OcrPreviewChars)
    {
        var preview = string.Join(' ', ocr.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
        if (preview.Length == 0)
            return "(empty)";
        if (LooksSecret(preview))
            return "(redacted)";
        preview = preview.Replace('"', '\'');
        return preview.Length <= maxChars ? preview : preview[..maxChars];
    }

    public static string FormatSkipClick(string name) =>
        $"[vision] skip click {name} (already clicked this scene)";

    public static string FormatRetryClick(string name) =>
        $"[vision] retry click {name}";

    public static string FormatHeartbeat(VisionTickResult tick, bool hwndOk, string capture)
    {
        var lastClick = string.IsNullOrEmpty(tick.LastClickName) ? "-" : tick.LastClickName;
        var lobby = tick.LobbyModeSelected ? "done" : "pending";
        var extra = "";
        if (!string.IsNullOrWhiteSpace(tick.Username))
            extra += " user=" + tick.Username;
        if (!string.IsNullOrWhiteSpace(tick.UserId))
            extra += " userId=" + tick.UserId;
        if (!string.IsNullOrWhiteSpace(tick.TradeStartedHoldReason))
            extra += " tradeHold=" + tick.TradeStartedHoldReason;
        var backend = string.IsNullOrWhiteSpace(capture) ? "none" : capture;
        var aim = string.IsNullOrWhiteSpace(tick.AimSource) ? "" : " aim=" + tick.AimSource;
        return
            $"[vision] state={tick.Scene} autoClick={tick.AutoClick} lastClick={lastClick} lobbyMode={lobby} tradeStarted={(tick.TradeStartedSent ? "true" : "false")}{extra} hwndOk={(hwndOk ? "true" : "false")} capture={backend}{aim} ocr=\"{PreviewOcr(tick.OcrText)}\"";
    }

    public static string FormatSceneChange(SceneKind scene, string ocr) =>
        "[vision] scene=" + scene + " ocr=" + PreviewOcr(ocr);

    private static bool LooksSecret(string text) =>
        text.Contains(".ROBLOSECURITY", StringComparison.OrdinalIgnoreCase)
        || text.Contains("rbx-authentication-ticket", StringComparison.OrdinalIgnoreCase)
        || text.Contains("gameinfo:", StringComparison.OrdinalIgnoreCase);
}
