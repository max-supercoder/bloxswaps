using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core.Actions;

namespace BloxSwaps.BotAgent.Core.Vision;

public readonly record struct OverlayWriteResult(string LivePath, string? TimestampedPath);

public sealed class OverlayMarks
{
    public NormalizedRect? OcrBox { get; init; }

    public NormalizedRect? TemplateBox { get; init; }
}

/// <summary>
/// Lab HUD: HWND frame + layout outlines + click crosshair. PNG only — does not move the cursor.
/// </summary>
public static class OverlayDump
{
    public const string LiveFileName = "live-overlay.png";

    public const int KeepTimestamped = 8;

    public static readonly TimeSpan MinInterval = TimeSpan.FromSeconds(2);

    public static readonly (byte R, byte G, byte B) Username = (0, 220, 255);

    public static readonly (byte R, byte G, byte B) UserSlots = (255, 210, 40);

    public static readonly (byte R, byte G, byte B) BotSlots = (40, 220, 90);

    public static readonly (byte R, byte G, byte B) Inventory = (80, 140, 255);

    public static readonly (byte R, byte G, byte B) Accept = (40, 220, 80);

    public static readonly (byte R, byte G, byte B) Decline = (230, 50, 50);

    public static readonly (byte R, byte G, byte B) Crosshair = (255, 40, 200);

    public static readonly (byte R, byte G, byte B) Template = (255, 170, 30);

    public static readonly (byte R, byte G, byte B) OcrWord = (80, 255, 200);

    public static readonly (byte R, byte G, byte B) Banner = (12, 12, 16);

    public static readonly (byte R, byte G, byte B) BannerText = (240, 240, 245);

    public static string FormatLogLine() =>
        "[vision] overlay=apps/bot-agent/debug/frames/live-overlay.png";

    public static bool ShouldWrite(DateTime lastWriteUtc, DateTime nowUtc, bool isClick)
    {
        if (isClick)
            return true;
        if (lastWriteUtc == default)
            return true;
        return nowUtc - lastWriteUtc >= MinInterval;
    }

    public static int ToPx(double n, int size)
    {
        if (size <= 1)
            return 0;
        return Math.Clamp((int)Math.Round(n * size), 0, size - 1);
    }

    public static OverlayWriteResult Write(
        string debugDir,
        RgbImage frame,
        UiLayout layout,
        SceneKind scene,
        DateTime utcNow,
        IReadOnlyList<ClickCommand>? pendingClicks = null,
        string? lastClickName = null,
        bool timestampedCopy = false,
        OverlayMarks? marks = null)
    {
        Directory.CreateDirectory(debugDir);
        var annotated = Annotate(frame, layout, scene, utcNow, pendingClicks, lastClickName, marks);
        var livePath = Path.Combine(debugDir, LiveFileName);
        annotated.SavePng(livePath);

        string? stampedPath = null;
        if (timestampedCopy)
        {
            var stamp = utcNow.ToUniversalTime().ToString("yyyyMMdd_HHmmss_fff");
            stampedPath = Path.Combine(debugDir, stamp + "_overlay.png");
            annotated.SavePng(stampedPath);
            PruneTimestamped(debugDir);
        }

        FrameDump.Prune(debugDir);
        return new OverlayWriteResult(livePath, stampedPath);
    }

    public static RgbImage Annotate(
        RgbImage frame,
        UiLayout layout,
        SceneKind scene,
        DateTime utcNow,
        IReadOnlyList<ClickCommand>? pendingClicks,
        string? lastClickName,
        OverlayMarks? marks = null)
    {
        var img = frame.Clone();
        DrawBanner(img, scene, utcNow, pendingClicks);
        StrokeNormalized(img, layout.UsernameRegion, Username);
        foreach (var rect in layout.UserSlots)
            StrokeNormalized(img, rect, UserSlots);
        foreach (var rect in layout.BotSlots)
            StrokeNormalized(img, rect, BotSlots);
        foreach (var rect in layout.InventoryGrid)
            StrokeNormalized(img, rect, Inventory);

        DrawPlus(img, layout.TradeRequestAccept, Accept, arm: 5);
        DrawPlus(img, layout.TradeRequestDecline, Decline, arm: 5);
        DrawLabel(img, layout.TradeRequestAccept, "tradeRequestAccept", Accept, 8, -10);
        DrawLabel(img, layout.TradeRequestDecline, "tradeRequestDecline", Decline, 8, 6);

        if (marks?.OcrBox is { } ocrBox)
        {
            StrokeNormalized(img, ocrBox, OcrWord, thickness: 2);
            DrawLabel(img, Centroid(ocrBox), "ocr", OcrWord, 8, -12);
        }

        if (marks?.TemplateBox is { } tmplBox)
        {
            StrokeNormalized(img, tmplBox, Template, thickness: 2);
            DrawLabel(img, Centroid(tmplBox), "tmpl", Template, 8, 8);
        }

        foreach (var click in pendingClicks ?? [])
        {
            DrawCrosshair(img, click.Point, Crosshair, arm: 12);
            DrawLabel(img, click.Point, click.Name, Crosshair, 10, -14);
        }

        return img;
    }

    public static NormalizedPoint? ResolvePoint(UiLayout layout, string? name)
    {
        if (string.IsNullOrWhiteSpace(name))
            return null;
        return name.Replace("-", "_", StringComparison.Ordinal).ToLowerInvariant() switch
        {
            "trade_request_accept" or "traderequestaccept" => layout.TradeRequestAccept,
            "trade_request_decline" or "traderequestdecline" => layout.TradeRequestDecline,
            "accept_trade" or "accepttrade" => layout.AcceptTrade,
            "confirm_accept" or "confirmaccept" => layout.ConfirmAccept,
            "decline_trade" or "declinetrade" => layout.DeclineTrade,
            "cancel_trade" or "canceltrade" => layout.CancelTrade,
            "claim_popup" or "claimpopup" => layout.ClaimPopup,
            "disconnect_leave" or "disconnectleave" => layout.DisconnectLeave,
            "disconnect_reconnect" or "disconnectreconnect" => layout.DisconnectReconnect,
            "inventory_open" or "inventoryopen" => layout.InventoryOpen,
            "inventory_close" or "inventoryclose" => layout.InventoryClose,
            "inventory_search" or "inventorysearch" => layout.InventorySearch,
            "inventory_first_slot" or "inventoryfirstslot" => layout.InventoryFirstSlot,
            "chat_bar" or "chatbar" => layout.ChatBar,
            "server" => layout.Server,
            "lobby_mode" or "lobbymode" => layout.LobbyMode,
            "device_select_pc" or "deviceselectpc" => layout.DeviceSelectPc,
            _ => null,
        };
    }

    private static void DrawBanner(
        RgbImage img,
        SceneKind scene,
        DateTime utcNow,
        IReadOnlyList<ClickCommand>? pending)
    {
        var scale = img.Width >= 800 ? 2 : 1;
        var click = pending is { Count: > 0 } ? pending[0].Name : null;
        var text = scene + " " + utcNow.ToUniversalTime().ToString("HH:mm:ss") + "Z"
            + (string.IsNullOrWhiteSpace(click) ? "" : " " + click);
        var height = 7 * scale + 6;
        img.FillRect(0, 0, img.Width, height, Banner.R, Banner.G, Banner.B);
        DrawText(img, 4, 3, text, BannerText, scale);
    }

    private static NormalizedPoint Centroid(NormalizedRect rect) =>
        new() { X = rect.X + rect.W * 0.5, Y = rect.Y + rect.H * 0.5 };

    private static void StrokeNormalized(
        RgbImage img,
        NormalizedRect rect,
        (byte R, byte G, byte B) color,
        int thickness = 1)
    {
        var x = (int)Math.Round(rect.X * img.Width);
        var y = (int)Math.Round(rect.Y * img.Height);
        var w = Math.Max(1, (int)Math.Round(rect.W * img.Width));
        var h = Math.Max(1, (int)Math.Round(rect.H * img.Height));
        img.StrokeRect(x, y, w, h, color.R, color.G, color.B, thickness);
    }

    private static void DrawPlus(RgbImage img, NormalizedPoint point, (byte R, byte G, byte B) color, int arm)
    {
        var x = ToPx(point.X, img.Width);
        var y = ToPx(point.Y, img.Height);
        img.FillRect(x - arm, y, arm * 2 + 1, 1, color.R, color.G, color.B);
        img.FillRect(x, y - arm, 1, arm * 2 + 1, color.R, color.G, color.B);
    }

    private static void DrawCrosshair(RgbImage img, NormalizedPoint point, (byte R, byte G, byte B) color, int arm)
    {
        var x = ToPx(point.X, img.Width);
        var y = ToPx(point.Y, img.Height);
        img.FillRect(x - arm, y - 1, arm * 2 + 1, 3, color.R, color.G, color.B);
        img.FillRect(x - 1, y - arm, 3, arm * 2 + 1, color.R, color.G, color.B);
    }

    private static void DrawLabel(
        RgbImage img,
        NormalizedPoint point,
        string text,
        (byte R, byte G, byte B) color,
        int dx,
        int dy)
    {
        var x = ToPx(point.X, img.Width) + dx;
        var y = ToPx(point.Y, img.Height) + dy;
        DrawText(img, x, y, text, color, scale: 1);
    }

    private static void DrawText(RgbImage img, int x, int y, string text, (byte R, byte G, byte B) color, int scale)
    {
        var cx = x;
        foreach (var ch in text.ToUpperInvariant())
        {
            if (!Glyphs.TryGetValue(ch, out var rows))
            {
                cx += 4 * scale;
                continue;
            }

            for (var row = 0; row < rows.Length; row++)
            {
                var bits = rows[row];
                for (var col = 0; col < 5; col++)
                {
                    if (bits[col] != '1')
                        continue;
                    img.FillRect(cx + col * scale, y + row * scale, scale, scale, color.R, color.G, color.B);
                }
            }

            cx += 6 * scale;
        }
    }

    private static void PruneTimestamped(string debugDir)
    {
        var files = Directory.GetFiles(debugDir, "*_overlay.png")
            .Where(f => !string.Equals(Path.GetFileName(f), LiveFileName, StringComparison.OrdinalIgnoreCase))
            .OrderBy(f => f, StringComparer.Ordinal)
            .ToList();
        while (files.Count > KeepTimestamped)
        {
            try { File.Delete(files[0]); }
            catch { /* ignore busy lab files */ }
            files.RemoveAt(0);
        }
    }

    private static readonly Dictionary<char, string[]> Glyphs = new()
    {
        ['0'] = ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
        ['1'] = ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
        ['2'] = ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
        ['3'] = ["01110", "10001", "00001", "00110", "00001", "10001", "01110"],
        ['4'] = ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
        ['5'] = ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
        ['6'] = ["01110", "10000", "11110", "10001", "10001", "10001", "01110"],
        ['7'] = ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
        ['8'] = ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
        ['9'] = ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
        ['A'] = ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
        ['B'] = ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
        ['C'] = ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
        ['D'] = ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
        ['E'] = ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
        ['F'] = ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
        ['G'] = ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
        ['H'] = ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
        ['I'] = ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
        ['J'] = ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
        ['K'] = ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
        ['L'] = ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
        ['M'] = ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
        ['N'] = ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
        ['O'] = ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
        ['P'] = ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
        ['Q'] = ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
        ['R'] = ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
        ['S'] = ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
        ['T'] = ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
        ['U'] = ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
        ['V'] = ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
        ['W'] = ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
        ['X'] = ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
        ['Y'] = ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
        ['Z'] = ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
        [':'] = ["00000", "00100", "00100", "00000", "00100", "00100", "00000"],
        ['_'] = ["00000", "00000", "00000", "00000", "00000", "00000", "11111"],
        ['-'] = ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
        ['.'] = ["00000", "00000", "00000", "00000", "00000", "00100", "00100"],
        ['/'] = ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
        [' '] = ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
    };
}
