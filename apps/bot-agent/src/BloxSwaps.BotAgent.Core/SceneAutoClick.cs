using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Core;

/// <summary>
/// Scene auto-clicks use the real OS cursor (SetCursorPos). Fire once per visit so idle ticks
/// do not steal the cursor. TradeRequest retries every 2s while the request is still up.
/// Unattended: one bot per PC.
/// </summary>
public static class SceneAutoClick
{
    public const int TradeRequestRetryAfterMs = 2000;

    public static bool IsDebouncedScene(SceneKind scene) =>
        scene is SceneKind.DeviceSelect or SceneKind.TradeRequest or SceneKind.Disconnect;

    public static bool ShouldAutoClick(SceneKind scene, SceneKind? lastClickedScene) =>
        IsDebouncedScene(scene) && lastClickedScene != scene;

    public static bool ShouldRetryTradeRequest(
        SceneKind scene,
        SceneKind? lastClickedScene,
        int clicksThisVisit,
        DateTimeOffset lastClickAt,
        DateTimeOffset now) =>
        scene == SceneKind.TradeRequest
        && lastClickedScene == SceneKind.TradeRequest
        && clicksThisVisit > 0
        && now - lastClickAt >= TimeSpan.FromMilliseconds(TradeRequestRetryAfterMs);
}

/// <summary>
/// After connect, once the HUD classifies as Lobby, open Server Settings and pick Modes → Lobby.
/// Once per agent lifetime (not every lobby re-entry, not every 250ms tick).
/// </summary>
public static class LobbyModeStartup
{
    public const int LobbyClickDelayMs = 450;

    public const int ServerRetryAfterMs = 2000;

    public const int MaxServerAttempts = 3;

    /// <summary>Server Settings panel is open when its Modes copy OCRs in the LobbyModes region.</summary>
    public static bool ModesPanelVisible(string modesOcr) =>
        OcrFuzzy.ContainsPhrase(modesOcr, "modes") || OcrFuzzy.ContainsPhrase(modesOcr, "lobby");

    public static bool ShouldRetryServer(
        SceneKind scene,
        bool alreadySelected,
        bool serverClicked,
        int attempts,
        DateTimeOffset lastClickAt,
        DateTimeOffset now) =>
        ShouldSelect(scene, alreadySelected)
        && serverClicked
        && attempts < MaxServerAttempts
        && now - lastClickAt >= TimeSpan.FromMilliseconds(ServerRetryAfterMs);

    public static bool ShouldSelect(SceneKind scene, bool alreadySelected) =>
        scene == SceneKind.Lobby && !alreadySelected;

    public static bool ShouldClickServer(SceneKind scene, bool alreadySelected, bool serverClicked) =>
        ShouldSelect(scene, alreadySelected) && !serverClicked;

    public static bool ShouldClickLobbyMode(
        SceneKind scene,
        bool alreadySelected,
        bool serverClicked,
        DateTimeOffset lastClickAt,
        DateTimeOffset now) =>
        ShouldSelect(scene, alreadySelected)
        && serverClicked
        && now - lastClickAt >= TimeSpan.FromMilliseconds(LobbyClickDelayMs);
}
