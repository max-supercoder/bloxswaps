using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core.Actions;
using BloxSwaps.BotAgent.Core.Protocol;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Core;

public sealed class VisionTickResult
{
    public required SceneKind Scene { get; init; }

    public IReadOnlyList<string> OutboundJson { get; init; } = [];

    public IReadOnlyList<ClickCommand> AutoClicks { get; init; } = [];

    public SlotMatchResult? Slots { get; init; }

    public bool EmittedNamedTradeUpdated { get; init; }

    public IReadOnlyList<string> DumpedFrames { get; init; } = [];

    public string OcrText { get; init; } = "";

    /// <summary>click, debounced, or none.</summary>
    public string AutoClick { get; init; } = "none";

    public string? LastClickName { get; init; }

    /// <summary>Set once when debounce first blocks a scene auto-click this visit.</summary>
    public string? SkippedAutoClick { get; init; }

    /// <summary>Set when TradeRequest Accept is fired again after a miss window.</summary>
    public string? RetryAutoClick { get; init; }

    public bool LobbyModeSelected { get; init; }

    public bool TradeStartedSent { get; init; }

    public string? Username { get; init; }

    public string? UserId { get; init; }

    /// <summary>When TradeWindow and trade_started not sent: no username / userid resolve failed.</summary>
    public string? TradeStartedHoldReason { get; init; }

    /// <summary>ocr, template, cluster, or layout — how the pending auto-click was aimed.</summary>
    public string? AimSource { get; init; }

    public NormalizedRect? OcrBox { get; init; }

    public NormalizedRect? TemplateBox { get; init; }

    public string? OfferFillLog { get; init; }
}

/// <summary>
/// One HWND vision tick: classify, auto-accept request once per visit, emit trade_* only when icon+OCR agree.
/// DeviceSelect is skipped unless the GUI actually appears.
/// </summary>
public sealed class VisionLoop
{
    public VisionLoop(
        string botId,
        UiLayout layout,
        IReadOnlyList<HashedCatalogItem> catalog,
        string debugFramesDir,
        IOcrReader ocr,
        IUserIdResolver userIds,
        TimeProvider? time = null,
        ButtonTemplates? templates = null)
    {
        _botId = botId;
        _layout = layout;
        Catalog = catalog;
        _debugFramesDir = debugFramesDir;
        _ocr = ocr;
        _userIds = userIds;
        _time = time ?? TimeProvider.System;
        _templates = templates ?? ButtonTemplates.Empty;
        State = new BotSessionState();
    }

    private readonly string _botId;
    private readonly UiLayout _layout;
    private readonly TimeProvider _time;
    public IReadOnlyList<HashedCatalogItem> Catalog { get; }
    private readonly string _debugFramesDir;
    private readonly IOcrReader _ocr;
    private readonly IUserIdResolver _userIds;
    private readonly ButtonTemplates _templates;
    private bool _debounceSkipLogged;

    public BotSessionState State { get; }

    public void BeginOfferFill(IReadOnlyList<TradeItemDto> items)
    {
        State.OfferFill = new OfferFillState
        {
            Requested = items,
            Phase = OfferFillPhase.Search,
        };
    }

    public string ReadFullOcr(RgbImage frame) => _ocr.Recognize(OcrPreprocess.ForOcr(frame));

    public OcrFrameResult ReadOcrFrame(RgbImage frame) => _ocr.RecognizeFrame(OcrPreprocess.ForOcr(frame));

    public OcrFrameResult ReadRegion(RgbImage frame, NormalizedRect region) =>
        LayoutOcr.Read(_ocr, frame, region);

    public async Task<VisionTickResult> TickAsync(RgbImage frame, CancellationToken cancellationToken = default)
    {
        var sceneOcr = LayoutOcr.ReadMany(_ocr, frame, _layout.SceneOcrRegions());
        var fullOcr = sceneOcr.Text;
        var scene = SceneClassifier.Classify(frame, fullOcr);
        var previous = State.LastScene;
        State.LastScene = scene;

        var outbound = new List<string>();
        var clicks = new List<ClickCommand>();
        var dumped = new List<string>();
        SlotMatchResult? slots = null;
        var emittedUpdated = false;
        string? skipped = null;
        string? retry = null;
        string? tradeHold = null;
        string? aimSource = null;
        string? fillLog = null;
        NormalizedRect? ocrBox = null;
        NormalizedRect? templateBox = null;
        var tickUsername = State.Username;
        var tickUserId = State.UserId;

        switch (scene)
        {
            case SceneKind.DeviceSelect:
                (skipped, retry) = MaybeAutoClick(clicks, scene, "device_select_pc", _layout.DeviceSelectPc);
                break;
            case SceneKind.TradeRequest:
                // SceneOcrRegions already OCR'd the sidebar this tick; reuse those words
                // instead of a second crop+OCR round-trip of the same region.
                var sidebarWords = OcrGeometry.WordsWithin(sceneOcr.Words, _layout.RequestSidebar);
                var acceptAim = ButtonAim.TradeRequestAccept(sidebarWords, frame, _templates, _layout.TradeRequestAccept);
                aimSource = acceptAim.Source;
                ocrBox = acceptAim.OcrBox;
                templateBox = acceptAim.TemplateBox;
                (skipped, retry) = MaybeAutoClick(clicks, scene, "trade_request_accept", acceptAim.Point);
                break;
            case SceneKind.TradeWindow:
                (slots, emittedUpdated, var tradeJson, var tradeDumps, tradeHold, tickUsername, tickUserId, var fillClicks, fillLog) =
                    await HandleTradeWindowAsync(frame, cancellationToken);
                outbound.AddRange(tradeJson);
                dumped.AddRange(tradeDumps);
                clicks.AddRange(fillClicks);
                break;
            case SceneKind.Disconnect:
                (skipped, retry) = MaybeAutoClick(clicks, scene, "disconnect_reconnect", _layout.DisconnectReconnect);
                if (!State.DisconnectModalSent)
                {
                    outbound.Add(MessageFactory.DisconnectModal(_botId, fullOcr, "Disconnected", fullOcr));
                    State.DisconnectModalSent = true;
                }
                break;
            case SceneKind.Lobby:
                if (previous == SceneKind.TradeWindow)
                    outbound.AddRange(HandleTradeClosed());
                var lobbyAim = MaybeSelectLobbyMode(clicks, frame);
                if (lobbyAim is not null)
                {
                    aimSource = lobbyAim.Source;
                    ocrBox = lobbyAim.OcrBox;
                    templateBox = lobbyAim.TemplateBox;
                }
                break;
            default:
                if (previous == SceneKind.TradeWindow && scene is SceneKind.Inventory or SceneKind.Unknown)
                    outbound.AddRange(HandleTradeClosed());
                break;
        }

        if (!SceneAutoClick.IsDebouncedScene(scene))
        {
            State.LastAutoClickedScene = null;
            State.AutoClickCountThisVisit = 0;
            _debounceSkipLogged = false;
        }

        if (scene != SceneKind.Disconnect)
            State.DisconnectModalSent = false;

        var autoClick = clicks.Count > 0
            ? "click"
            : SceneAutoClick.IsDebouncedScene(scene) && State.LastAutoClickedScene == scene
                ? "debounced"
                : "none";

        return new VisionTickResult
        {
            Scene = scene,
            OutboundJson = outbound,
            AutoClicks = clicks,
            Slots = slots,
            EmittedNamedTradeUpdated = emittedUpdated,
            DumpedFrames = dumped,
            OcrText = fullOcr,
            AutoClick = autoClick,
            LastClickName = State.LastAutoClickName,
            SkippedAutoClick = skipped,
            RetryAutoClick = retry,
            LobbyModeSelected = State.LobbyModeSelected,
            TradeStartedSent = State.TradeStartedSent,
            Username = tickUsername,
            UserId = tickUserId,
            TradeStartedHoldReason = tradeHold,
            AimSource = aimSource,
            OcrBox = ocrBox,
            TemplateBox = templateBox,
            OfferFillLog = fillLog,
        };
    }

    private (string? Skipped, string? Retry) MaybeAutoClick(
        List<ClickCommand> clicks,
        SceneKind scene,
        string name,
        NormalizedPoint point)
    {
        if (SceneAutoClick.ShouldAutoClick(scene, State.LastAutoClickedScene))
        {
            FireAutoClick(clicks, scene, name, point, isRetry: false);
            return (null, null);
        }

        if (SceneAutoClick.ShouldRetryTradeRequest(
                scene,
                State.LastAutoClickedScene,
                State.AutoClickCountThisVisit,
                State.LastAutoClickAt,
                _time.GetUtcNow()))
        {
            FireAutoClick(clicks, scene, name, point, isRetry: true);
            _debounceSkipLogged = false;
            return (null, name);
        }

        if (State.LastAutoClickedScene == scene && !_debounceSkipLogged)
        {
            _debounceSkipLogged = true;
            return (name, null);
        }

        return (null, null);
    }

    private void FireAutoClick(
        List<ClickCommand> clicks,
        SceneKind scene,
        string name,
        NormalizedPoint point,
        bool isRetry)
    {
        clicks.Add(new ClickCommand { Name = name, Point = point });
        State.LastAutoClickedScene = scene;
        State.LastAutoClickName = name;
        State.LastAutoClickAt = _time.GetUtcNow();
        State.AutoClickCountThisVisit = isRetry ? State.AutoClickCountThisVisit + 1 : 1;
    }

    private ButtonAimResult? MaybeSelectLobbyMode(
        List<ClickCommand> clicks,
        RgbImage frame)
    {
        if (LobbyModeStartup.ShouldClickServer(SceneKind.Lobby, State.LobbyModeSelected, State.LobbyServerClicked))
            return ClickServer(clicks, frame);

        if (!LobbyModeStartup.ShouldClickLobbyMode(
                SceneKind.Lobby,
                State.LobbyModeSelected,
                State.LobbyServerClicked,
                State.LastAutoClickAt,
                _time.GetUtcNow()))
            return null;

        var modes = LayoutOcr.Read(_ocr, frame, _layout.LobbyModes);
        if (!LobbyModeStartup.ModesPanelVisible(modes.Text)
            && State.LobbyServerAttempts < LobbyModeStartup.MaxServerAttempts)
        {
            // Panel not open — the Server click likely missed. Re-click instead of
            // clicking Lobby into empty world geometry. Blind fallback after max attempts.
            return LobbyModeStartup.ShouldRetryServer(
                    SceneKind.Lobby,
                    State.LobbyModeSelected,
                    State.LobbyServerClicked,
                    State.LobbyServerAttempts,
                    State.LastAutoClickAt,
                    _time.GetUtcNow())
                ? ClickServer(clicks, frame)
                : null;
        }

        var lobby = ButtonAim.LobbyMode(modes.Words, frame, _templates, _layout.LobbyMode);
        clicks.Add(new ClickCommand { Name = "lobby_mode", Point = lobby.Point });
        State.LobbyModeSelected = true;
        State.LastAutoClickName = "lobby_mode";
        State.LastAutoClickAt = _time.GetUtcNow();
        return lobby;
    }

    private ButtonAimResult ClickServer(List<ClickCommand> clicks, RgbImage frame)
    {
        var hud = LayoutOcr.Read(_ocr, frame, _layout.LobbyHud);
        var aim = ButtonAim.Server(hud.Words, frame, _templates, _layout.Server);
        clicks.Add(new ClickCommand { Name = "server", Point = aim.Point });
        State.LobbyServerClicked = true;
        State.LobbyServerAttempts++;
        State.LastAutoClickName = "server";
        State.LastAutoClickAt = _time.GetUtcNow();
        return aim;
    }

    private async Task<(SlotMatchResult Slots, bool EmittedUpdated, List<string> Json, List<string> Dumps, string? HoldReason, string? Username, string? UserId, List<ClickCommand> FillClicks, string? FillLog)> HandleTradeWindowAsync(
        RgbImage frame,
        CancellationToken cancellationToken)
    {
        var ocrBySlot = ReadSlotOcr(frame);
        var match = SlotMatcher.Match(frame, _layout, Catalog, ocrBySlot);
        var json = new List<string>();
        var dumps = new List<string>();
        var fillClicks = new List<ClickCommand>();
        string? fillLog = null;
        var emittedUpdated = false;
        var username = State.Username;
        var userId = State.UserId;
        string? holdReason = null;

        if (!State.TradeStartedSent)
        {
            username = ExtractUsername(frame);
            userId = username is null ? null : await _userIds.ResolveUserIdAsync(username, cancellationToken);
            if (!string.IsNullOrWhiteSpace(username) && !string.IsNullOrWhiteSpace(userId))
            {
                State.Username = username;
                State.UserId = userId;
                State.RememberPlayer(new ObservedPlayerDto
                {
                    Username = username,
                    DisplayName = username,
                    UserId = long.TryParse(userId, out var id) ? id : 0,
                    IsLoaded = true,
                });
                json.Add(MessageFactory.TradeStarted(
                    _botId,
                    userId,
                    username,
                    userInventory: null,
                    botInventory: State.LastBotInventory));
                State.TradeStartedSent = true;
                State.BotInventoryBaseline = State.LastBotInventory;
            }
            else if (string.IsNullOrWhiteSpace(username))
            {
                holdReason = "no username";
            }
            else
            {
                holdReason = "userid resolve failed";
            }
        }

        if (match.AllAgreed)
        {
            if (State.TradeStartedSent && !string.IsNullOrWhiteSpace(State.UserId)
                && (!ItemsEqual(match.UserItems, State.LastUserItems)
                    || !ItemsEqual(match.BotItems, State.LastBotItems)))
            {
                json.Add(MessageFactory.TradeUpdated(
                    _botId,
                    State.UserId,
                    match.UserItems,
                    match.BotItems,
                    State.CurrentBotTradeId));
                emittedUpdated = true;
                State.LastUserItems = match.UserItems;
                State.LastBotItems = match.BotItems;
            }

            if (!State.AcceptRequestedSent
                && State.CurrentBotTradeId is int tradeId
                && TradeAcceptUi.IsReady(frame, _layout)
                && !string.IsNullOrWhiteSpace(State.UserId))
            {
                json.Add(MessageFactory.TradeAcceptRequested(
                    _botId,
                    tradeId,
                    State.UserId,
                    match.UserItems,
                    match.BotItems));
                State.AcceptRequestedSent = true;
            }
        }
        else
        {
            var now = _time.GetUtcNow();
            if (FrameDump.ShouldDump(State.LastDisagreeDumpAt, now))
            {
                dumps.AddRange(FrameDump.DumpDisagreement(_debugFramesDir, frame, match));
                FrameDump.Prune(_debugFramesDir);
                State.LastDisagreeDumpAt = now;
            }
        }

        if (State.TradeStartedSent && State.OfferFill is { } fill && !fill.Done)
        {
            var query = fill.ItemIndex < fill.Requested.Count ? fill.Requested[fill.ItemIndex].Name : null;
            var search = InventorySearchUi.Read(_ocr, frame, _layout, query);
            var grid = MatchInventoryGrid(frame);
            var step = OfferFillPlanner.Next(new OfferFillContext
            {
                State = fill,
                Layout = _layout,
                Now = _time.GetUtcNow(),
                Catalog = Catalog,
                SearchLooksEmpty = search.LooksEmpty,
                SearchLooksFilled = search.LooksFilled,
                GridSlots = grid,
                BotSlots = match.BotSlots,
            });
            fillLog = step.Log;
            if (step.Click is not null)
            {
                fillClicks.Add(step.Click);
                State.LastAutoClickName = step.Click.Name;
                State.LastAutoClickAt = _time.GetUtcNow();
            }
        }

        return (match, emittedUpdated, json, dumps, holdReason, State.Username ?? username, State.UserId ?? userId, fillClicks, fillLog);
    }

    private List<string> HandleTradeClosed()
    {
        var json = new List<string>();
        if (!State.TradeStartedSent)
            return json;

        var moved = InventorySnapshot.ItemsMoved(State.BotInventoryBaseline, State.LastBotInventory);
        if (moved)
        {
            json.Add(MessageFactory.TradeCompleted(
                _botId,
                State.CurrentBotTradeId,
                State.UserId,
                State.LastUserItems,
                State.LastUserItems,
                State.LastBotItems));
        }
        else
        {
            json.Add(MessageFactory.TradeCancelled(_botId, State.CurrentBotTradeId));
        }

        State.ResetTrade();
        return json;
    }

    private Dictionary<SlotMatcher.SlotKey, string> ReadSlotOcr(RgbImage frame)
    {
        var map = new Dictionary<SlotMatcher.SlotKey, string>();
        void Side(IReadOnlyList<NormalizedRect> rects, SlotSide side)
        {
            for (var i = 0; i < rects.Count; i++)
            {
                var crop = SlotMatcher.CropNormalized(frame, rects[i]);
                // Name sits just under the icon in MM2.
                var nameBand = crop.Height > 8
                    ? crop.Crop(0, (int)(crop.Height * 0.72), crop.Width, Math.Max(4, (int)(crop.Height * 0.28)))
                    : crop;
                var text = _ocr.Recognize(OcrPreprocess.ForOcr(nameBand)).Trim();
                if (!string.IsNullOrWhiteSpace(text))
                    map[new SlotMatcher.SlotKey(side, i)] = text;
            }
        }

        Side(_layout.UserSlots, SlotSide.User);
        Side(_layout.BotSlots, SlotSide.Bot);
        return map;
    }

    private List<SlotMatch> MatchInventoryGrid(RgbImage frame)
    {
        var matches = new List<SlotMatch>(_layout.InventoryGrid.Count);
        for (var i = 0; i < _layout.InventoryGrid.Count; i++)
        {
            var crop = SlotMatcher.CropNormalized(frame, _layout.InventoryGrid[i]);
            var nameBand = crop.Height > 8
                ? crop.Crop(0, (int)(crop.Height * 0.72), crop.Width, Math.Max(4, (int)(crop.Height * 0.28)))
                : crop;
            var text = _ocr.Recognize(OcrPreprocess.ForOcr(nameBand)).Trim();
            matches.Add(SlotMatcher.MatchCrop(i, SlotSide.Bot, crop, Catalog, text));
        }

        return matches;
    }

    private string? ExtractUsername(RgbImage frame)
    {
        var parsed = TradeUsername.Parse(LayoutOcr.Read(_ocr, frame, _layout.UsernameRegion, lightText: true).Text);
        if (parsed is not null)
            return parsed;

        parsed = TradeUsername.Parse(LayoutOcr.Read(_ocr, frame, _layout.TradePanel, lightText: true).Text);
        if (parsed is not null)
            return parsed;

        var wide = new NormalizedRect
        {
            X = Math.Max(0, _layout.UsernameRegion.X - 0.04),
            Y = Math.Max(0, _layout.UsernameRegion.Y - 0.02),
            W = Math.Min(0.28, _layout.UsernameRegion.W + 0.10),
            H = Math.Min(0.10, _layout.UsernameRegion.H + 0.04),
        };
        return TradeUsername.Parse(LayoutOcr.Read(_ocr, frame, wide, lightText: true).Text);
    }

    private static bool ItemsEqual(IReadOnlyList<TradeItemDto> a, IReadOnlyList<TradeItemDto> b)
    {
        if (a.Count != b.Count)
            return false;
        static string Key(TradeItemDto item) =>
            $"{item.Name}:{item.Category}:{item.Quantity}".ToLowerInvariant();
        return a.Select(Key).OrderBy(k => k, StringComparer.Ordinal)
            .SequenceEqual(b.Select(Key).OrderBy(k => k, StringComparer.Ordinal));
    }
}
