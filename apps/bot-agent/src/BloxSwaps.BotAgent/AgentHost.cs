using System.Diagnostics;
using System.Text.Json;
using BloxSwaps.BotAgent.Capture;
using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core;
using BloxSwaps.BotAgent.Core.Actions;
using BloxSwaps.BotAgent.Core.Protocol;
using BloxSwaps.BotAgent.Core.Vision;
using BloxSwaps.BotAgent.Input;
using BloxSwaps.BotAgent.Net;
using BloxSwaps.BotAgent.Ocr;
using BloxSwaps.BotAgent.Sandbox;
using BloxSwaps.BotAgent.Ws;

namespace BloxSwaps.BotAgent;

internal sealed class AgentHost : IAsyncDisposable
{
    public AgentHost(AgentConfig config)
    {
        _config = config;
        _layout = LoadLayout(config.UiLayoutPath);
        _mapper = new TradeActionMapper(_layout);
        _dispatcher = new IncomingDispatcher();
        _dispatcher.BotActionReceived += envelope => _pendingActions.Enqueue(envelope);
    }

    private readonly AgentConfig _config;
    private readonly UiLayout _layout;
    private readonly TradeActionMapper _mapper;
    private readonly IncomingDispatcher _dispatcher;
    private readonly Queue<BotActionEnvelope> _pendingActions = new();
    private BotWebSocketClient? _ws;
    private Process? _player;
    private IntPtr _hwnd;
    private HwndFrameSource? _frames;
    private VisionLoop? _loop;
    private IClicker? _clicker;
    private SceneKind? _loggedScene;
    private int _visionTicks;
    private DateTime _lastOverlayUtc;
    private bool _loggedCaptureSize;

    public async Task RunAsync(CancellationToken cancellationToken)
    {
        var config = _config;
        var overlay = await BootstrapClient.TryFetchAsync(config, cancellationToken);
        if (overlay is not null)
            config = config.WithBootstrap(overlay);

        config.ValidateForConnect();
        Directory.CreateDirectory(config.DebugFramesDir);
        var catalog = LoadCatalog(config);
        var ocr = new WindowsOcrEngine();
        var templates = ButtonTemplates.LoadFromFixtures();
        _loop = new VisionLoop(
            config.Bootstrap.BotId,
            _layout,
            catalog,
            config.DebugFramesDir,
            ocr,
            new RobloxUserIdResolver(),
            templates: templates);

        if (config.SkipLaunch)
        {
            Console.WriteLine("[host] BOT_SKIP_LAUNCH=true — WebSocket only, no Roblox HWND.");
        }
        else if (TryAttachExistingPlayer())
        {
            BindCaptureOrHalt();
        }
        else if (config.AttachExisting)
        {
            throw new InvalidOperationException(
                "BOT_ATTACH_EXISTING=true but no visible RobloxPlayerBeta HWND (>=800x450).");
        }
        else
        {
            config.ValidateForLaunch();
            await LaunchPlayerAsync(config, cancellationToken);
        }

        _clicker = new SendInputClicker(() => _hwnd);
        await ConnectAndHandshakeAsync(config, cancellationToken);

        var receive = ReceiveLoopAsync(cancellationToken);
        var vision = VisionLoopAsync(cancellationToken);
        var done = await Task.WhenAny(receive, vision);
        await done;
    }

    private async Task LaunchPlayerAsync(AgentConfig config, CancellationToken cancellationToken)
    {
        Console.WriteLine("[launch] Watch for the Roblox Player window on this desktop.");
        var ticket = await AuthTicketClient.FetchAsync(config, cancellationToken);
        _player = RobloxLauncher.Launch(config.Bootstrap.PlaceId, config.Bootstrap.LinkCode, ticket);
        Console.WriteLine("[launch] pid=" + _player.Id + " roblox-player protocol (ticket not logged). Close other Roblox Player windows first.");
        _hwnd = WindowFinder.WaitForSingleHwnd(_player.Id, TimeSpan.FromSeconds(90));
        Console.WriteLine("[hwnd] " + _hwnd);
        BindCaptureOrHalt();
        await Task.Delay(500, cancellationToken);
    }

    private bool TryAttachExistingPlayer()
    {
        if (!WindowFinder.TryFindExistingPlayer(out var hwnd, out var processId))
            return false;

        _hwnd = hwnd;
        try
        {
            _player = Process.GetProcessById(processId);
        }
        catch (ArgumentException)
        {
            _player = null;
        }

        Console.WriteLine("[attach] existing RobloxPlayerBeta pid=" + processId + " hwnd=" + hwnd + " (no auth ticket).");
        return true;
    }

    private void BindCaptureOrHalt()
    {
        PlayerWindow.ResizeClientOrHalt(_hwnd, _layout.ClientSize.Width, _layout.ClientSize.Height);
        _frames = new HwndFrameSource(_hwnd);
    }

    private RgbImage CaptureClient()
    {
        if (_frames is null)
            throw new InvalidOperationException("No HWND capture.");
        var raw = _frames.Capture();
        var aligned = ClientFrame.Align(raw, _layout.ClientSize.Width, _layout.ClientSize.Height);
        if (!_loggedCaptureSize)
        {
            _loggedCaptureSize = true;
            Console.WriteLine(
                raw.Width == aligned.Width && raw.Height == aligned.Height
                    ? $"[hwnd] capture {raw.Width}x{raw.Height}"
                    : $"[hwnd] capture {raw.Width}x{raw.Height} cropped to client {aligned.Width}x{aligned.Height}");
        }

        return aligned;
    }

    private async Task ConnectAndHandshakeAsync(AgentConfig config, CancellationToken cancellationToken)
    {
        var url = new Uri(config.Bootstrap.WsUrl);
        _ws = new BotWebSocketClient(url);
        var delay = TimeSpan.FromSeconds(2);
        for (var attempt = 1; ; attempt++)
        {
            cancellationToken.ThrowIfCancellationRequested();
            try
            {
                await _ws.ConnectAsync(cancellationToken);
                var hello = MessageFactory.OnConnect(
                    config.Bootstrap.BotId,
                    config.Bootstrap.AuthToken,
                    config.Bootstrap.JobId);
                await _ws.SendAsync(hello, cancellationToken);
                Console.WriteLine("[ws] on_connect sent to " + url);
                return;
            }
            catch (Exception ex) when (attempt < 10)
            {
                Console.WriteLine($"[ws] connect failed ({ex.Message}), retry {attempt} in {delay.TotalSeconds:0}s");
                await Task.Delay(delay, cancellationToken);
                delay = TimeSpan.FromSeconds(Math.Min(30, delay.TotalSeconds * 2));
            }
        }
    }

    private async Task ReceiveLoopAsync(CancellationToken cancellationToken)
    {
        if (_ws is null || _loop is null)
            return;
        while (!cancellationToken.IsCancellationRequested)
        {
            string? json;
            try
            {
                json = await _ws.ReceiveAsync(cancellationToken);
            }
            catch (Exception ex)
            {
                Console.WriteLine("[ws] receive ended: " + ex.Message);
                return;
            }

            if (json is null)
                return;
            _dispatcher.HandleJson(json);
            _loop.State.CurrentBotTradeId = _dispatcher.CurrentBotTradeId;
            while (_pendingActions.Count > 0)
                await HandleActionAsync(_pendingActions.Dequeue(), cancellationToken);
        }
    }

    private async Task VisionLoopAsync(CancellationToken cancellationToken)
    {
        if (_loop is null || _ws is null)
            return;
        while (!cancellationToken.IsCancellationRequested)
        {
            try
            {
                VisionTickResult? tick = null;
                if (_frames is not null)
                {
                    var frame = CaptureClient();
                    tick = await _loop.TickAsync(frame, cancellationToken);
                    if (tick.Scene != _loggedScene)
                    {
                        _loggedScene = tick.Scene;
                        Console.WriteLine(VisionDebug.FormatSceneChange(tick.Scene, tick.OcrText));
                    }

                    if (tick.SkippedAutoClick is not null)
                        Console.WriteLine(VisionDebug.FormatSkipClick(tick.SkippedAutoClick));
                    if (tick.RetryAutoClick is not null)
                        Console.WriteLine(VisionDebug.FormatRetryClick(tick.RetryAutoClick));

                    var firedClick = tick.AutoClicks.Count > 0;
                    if (firedClick || VisionDebug.ShouldHeartbeat(_visionTicks))
                        WriteOverlay(frame, tick, timestampedCopy: firedClick);

                    foreach (var json in tick.OutboundJson)
                        await _ws.SendAsync(json, cancellationToken);
                    foreach (var click in tick.AutoClicks)
                    {
                        if (click.DelayMs > 0)
                            await Task.Delay(click.DelayMs, cancellationToken);
                        Console.WriteLine(
                            "[click] " + click.Name
                            + (string.IsNullOrWhiteSpace(tick.AimSource) ? "" : " aim=" + tick.AimSource)
                            + (string.IsNullOrWhiteSpace(click.TypeText) ? "" : " type=" + click.TypeText));
                        for (var i = 0; i < Math.Max(1, click.Repeat); i++)
                            _clicker?.Click(click.Point);
                        if (!string.IsNullOrEmpty(click.TypeText))
                            _clicker?.TypeText(click.TypeText);
                    }

                    if (!string.IsNullOrWhiteSpace(tick.OfferFillLog))
                        Console.WriteLine("[offer] " + tick.OfferFillLog);

                    if (tick.DumpedFrames.Count > 0)
                        Console.WriteLine("[vision] disagree dump " + tick.DumpedFrames[0]);
                }

                if (VisionDebug.ShouldHeartbeat(_visionTicks))
                {
                    var snapshot = tick ?? HeartbeatFromState();
                    Console.WriteLine(VisionDebug.FormatHeartbeat(
                        snapshot,
                        hwndOk: _hwnd != IntPtr.Zero,
                        capture: _frames?.LastBackend ?? "none"));
                }

                _visionTicks++;
            }
            catch (Exception ex) when (!CaptureBackendPolicy.IsHalt(ex))
            {
                Console.WriteLine("[vision] " + ex.Message);
            }

            await Task.Delay(250, cancellationToken);
        }
    }

    private void WriteOverlay(RgbImage frame, VisionTickResult tick, bool timestampedCopy)
    {
        var now = DateTime.UtcNow;
        if (!OverlayDump.ShouldWrite(_lastOverlayUtc, now, isClick: timestampedCopy))
            return;
        try
        {
            OverlayDump.Write(
                _config.DebugFramesDir,
                frame,
                _layout,
                tick.Scene,
                now,
                tick.AutoClicks,
                tick.LastClickName,
                timestampedCopy,
                new OverlayMarks
                {
                    OcrBox = tick.OcrBox,
                    TemplateBox = tick.TemplateBox,
                });
            _lastOverlayUtc = now;
            Console.WriteLine(OverlayDump.FormatLogLine());
        }
        catch (Exception ex)
        {
            Console.WriteLine("[vision] overlay failed " + ex.Message);
        }
    }

    private VisionTickResult HeartbeatFromState()
    {
        var state = _loop!.State;
        return new VisionTickResult
        {
            Scene = state.LastScene,
            AutoClick = "none",
            LastClickName = state.LastAutoClickName,
            LobbyModeSelected = state.LobbyModeSelected,
            TradeStartedSent = state.TradeStartedSent,
            Username = state.Username,
            UserId = state.UserId,
        };
    }

    private async Task HandleActionAsync(BotActionEnvelope envelope, CancellationToken cancellationToken)
    {
        if (_ws is null || _loop is null)
            return;

        var mapped = envelope.Action == "accept_trade"
            ? await MapAcceptUntilReadyAsync(envelope, cancellationToken)
            : _mapper.Map(envelope);
        var success = true;
        if (mapped.Kind == ActionOutcomeKind.QueuedFill)
        {
            _loop.BeginOfferFill(mapped.RequestedItems);
            Console.WriteLine("[offer] queued " + mapped.RequestedItems.Count + " item(s) from Nest");
        }
        else if (mapped.Kind == ActionOutcomeKind.Clicks || mapped.Kind == ActionOutcomeKind.InventorySnapshot)
        {
            try
            {
                if (mapped.Clicks.Count > 0 && _frames is not null)
                {
                    WriteOverlay(
                        CaptureClient(),
                        new VisionTickResult
                        {
                            Scene = _loop.State.LastScene,
                            AutoClicks = mapped.Clicks,
                            LastClickName = mapped.Clicks[^1].Name,
                            LobbyModeSelected = _loop.State.LobbyModeSelected,
                            TradeStartedSent = _loop.State.TradeStartedSent,
                        },
                        timestampedCopy: true);
                }

                foreach (var click in mapped.Clicks)
                {
                    if (click.DelayMs > 0)
                        await Task.Delay(click.DelayMs, cancellationToken);
                    if (click.Name == "confirm_accept")
                        await WaitForConfirmPromptAsync(cancellationToken);
                    for (var i = 0; i < Math.Max(1, click.Repeat); i++)
                    {
                        _clicker?.Click(click.Point);
                        if (!string.IsNullOrEmpty(click.TypeText))
                            _clicker?.TypeText(click.TypeText);
                    }
                }
            }
            catch (Exception ex)
            {
                if (CaptureBackendPolicy.IsHalt(ex))
                    throw;
                success = false;
                Console.WriteLine("[click] " + ex.Message);
            }
        }

        IReadOnlyList<InventoryItemDto>? inventory = null;
        string? playerName = null;
        if (mapped.Kind == ActionOutcomeKind.InventorySnapshot && _frames is not null)
        {
            await Task.Delay(400, cancellationToken);
            var frame = CaptureClient();
            inventory = InventorySnapshot.FromGrid(
                frame,
                _layout,
                _loop.Catalog,
                new Dictionary<SlotMatcher.SlotKey, string>());
            _loop.State.LastBotInventory = inventory;
            if (envelope.Data.ValueKind == JsonValueKind.Object
                && envelope.Data.TryGetProperty("playerName", out var nameEl))
                playerName = nameEl.GetString();
        }

        var json = _mapper.ResponseJson(
            _config.Bootstrap.BotId,
            envelope,
            mapped,
            success,
            inventory,
            playerName,
            _loop.State.ObservedPlayers);
        await _ws.SendAsync(json, cancellationToken);
    }

    private async Task<MappedAction> MapAcceptUntilReadyAsync(
        BotActionEnvelope envelope,
        CancellationToken cancellationToken)
    {
        if (_frames is null || _loop is null)
            return _mapper.Map(envelope);

        var deadline = DateTime.UtcNow + TimeSpan.FromSeconds(8);
        MappedAction mapped = _mapper.Map(envelope);
        while (DateTime.UtcNow < deadline)
        {
            cancellationToken.ThrowIfCancellationRequested();
            var frame = CaptureClient();
            var confirmOcr = _loop.ReadRegion(frame, TradeAcceptUi.SampleRect(_layout)).Text;
            mapped = _mapper.Map(envelope, confirmOcr, frame: frame);
            if (mapped.Kind != ActionOutcomeKind.Pending)
                return mapped;
            await Task.Delay(200, cancellationToken);
        }

        return mapped;
    }

    private async Task WaitForConfirmPromptAsync(CancellationToken cancellationToken)
    {
        if (_frames is null || _loop is null)
            return;
        var deadline = DateTime.UtcNow + TimeSpan.FromSeconds(2);
        while (DateTime.UtcNow < deadline)
        {
            cancellationToken.ThrowIfCancellationRequested();
            var frame = CaptureClient();
            var ocr = _loop.ReadRegion(frame, TradeAcceptUi.SampleRect(_layout)).Text;
            if (TradeAcceptUi.IsConfirmPrompt(ocr))
                return;
            await Task.Delay(150, cancellationToken);
        }
    }

    private static UiLayout LoadLayout(string? path)
    {
        var resolved = path
            ?? Path.Combine(AppContext.BaseDirectory, "fixtures", "ui-layout.json");
        if (!File.Exists(resolved))
            return new UiLayout();
        var json = File.ReadAllText(resolved);
        return JsonSerializer.Deserialize<UiLayout>(json, AgentJson.Options) ?? new UiLayout();
    }

    private static IReadOnlyList<HashedCatalogItem> LoadCatalog(AgentConfig config)
    {
        var fromPath = Array.Empty<CatalogItem>();
        if (!string.IsNullOrWhiteSpace(config.CatalogPath))
        {
            if (Directory.Exists(config.CatalogPath))
                fromPath = LocalCatalogStore.LoadPngs(config.CatalogPath).ToArray();
            else if (File.Exists(config.CatalogPath))
                fromPath = LocalCatalogStore.LoadJson(config.CatalogPath).ToArray();
        }

        var items = LocalCatalogStore.Merge(
            config.Bootstrap.Catalog,
            fromPath,
            LocalCatalogStore.LoadPngs(LocalCatalogStore.DefaultDirectory()));
        Console.WriteLine("[catalog] " + items.Count + " image(s) hashed (drop PNGs in apps/bot-agent/fixtures/catalog)");

        return ItemCatalogHasher.HashCatalog(items, image =>
        {
            try
            {
                if (File.Exists(image))
                    return RgbImage.LoadPng(image);
                if (Uri.TryCreate(image, UriKind.Absolute, out var uri)
                    && uri.Scheme is "http" or "https")
                {
                    using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(10) };
                    var bytes = http.GetByteArrayAsync(uri).GetAwaiter().GetResult();
                    var tmp = Path.Combine(Path.GetTempPath(), "bloxswaps-catalog-" + Guid.NewGuid().ToString("N") + ".png");
                    File.WriteAllBytes(tmp, bytes);
                    try { return RgbImage.LoadPng(tmp); }
                    finally { try { File.Delete(tmp); } catch { /* ignore */ } }
                }
            }
            catch
            {
                // skip unreadable catalog rows
            }

            return null;
        });
    }

    public async ValueTask DisposeAsync()
    {
        _frames?.Dispose();
        if (_ws is not null)
            await _ws.DisposeAsync();
        // SPEC: Player MAY keep running when the agent exits. Do not Kill on Capture Failed.
        if (PlayerLifetimePolicy.ShouldTerminatePlayerOnAgentExit && _player is { HasExited: false })
        {
            try { _player.Kill(entireProcessTree: true); } catch { /* ignore */ }
        }

        _player?.Dispose();
    }
}
