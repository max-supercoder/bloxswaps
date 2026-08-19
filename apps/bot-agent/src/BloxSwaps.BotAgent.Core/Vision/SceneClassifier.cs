using BloxSwaps.BotAgent.Contracts;

namespace BloxSwaps.BotAgent.Core.Vision;

/// <summary>
/// Scene classifier. Synthetic tests stamp a solid 16px color bar along the top edge.
/// Live MM2 gold/blue HUD is not uniform — those frames classify from OCR only
/// (Disconnect → TradeRequest → TradeWindow → Lobby), else Unknown.
/// Do not invent Lobby or Disconnect from a dark/empty capture.
/// </summary>
public static class SceneClassifier
{
    public static readonly (byte R, byte G, byte B, SceneKind Kind)[] MarkerColors =
    [
        (180, 80, 220, SceneKind.Loading),
        (40, 90, 210, SceneKind.Lobby),
        (230, 140, 40, SceneKind.DeviceSelect),
        (230, 210, 50, SceneKind.TradeRequest),
        (40, 180, 90, SceneKind.TradeWindow),
        (40, 200, 200, SceneKind.Inventory),
        (210, 40, 50, SceneKind.Disconnect),
    ];

    public static bool HasDebugMarker(RgbImage frame) =>
        ReadMarker(frame) is not SceneKind.Unknown;

    public static SceneKind Classify(RgbImage frame, string? ocrText = null)
    {
        if (frame.IsPlaceholder)
            return SceneKind.Unknown;

        var marker = ReadMarker(frame);
        if (marker is not SceneKind.Unknown)
            return marker;

        if (!string.IsNullOrWhiteSpace(ocrText))
        {
            var text = NormalizeOcr(ocrText);
            if (OcrFuzzy.ContainsPhrase(text, "disconnected")
                || OcrFuzzy.ContainsPhrase(text, "reconnect")
                || OcrFuzzy.ContainsPhrase(text, "error 277")
                || OcrFuzzy.ContainsPhrase(text, "error code 277"))
                return SceneKind.Disconnect;
            if (OcrFuzzy.ContainsPhrase(text, "tablet") && OcrFuzzy.ContainsPhrase(text, "computer"))
                return SceneKind.DeviceSelect;
            if (IsTradeRequestOcr(text))
                return SceneKind.TradeRequest;
            if (IsTradeWindowOcr(text))
                return SceneKind.TradeWindow;
            if (OcrFuzzy.ContainsPhrase(text, "inventory") && OcrFuzzy.ContainsPhrase(text, "weapons"))
                return SceneKind.Inventory;
            if (OcrFuzzy.ContainsPhrase(text, "loading"))
                return SceneKind.Loading;
            if (IsLobbyOcr(text))
                return SceneKind.Lobby;
        }

        return SceneKind.Unknown;
    }

    public static RgbImage StampMarker(RgbImage frame, SceneKind kind)
    {
        var match = MarkerColors.FirstOrDefault(m => m.Kind == kind);
        if (match.Kind == SceneKind.Unknown)
            return frame;
        var stamped = frame.Clone();
        stamped.FillRect(0, 0, stamped.Width, 16, match.R, match.G, match.B);
        return stamped;
    }

    public static SceneKind ParseName(string scene)
    {
        return scene.Trim().ToLowerInvariant() switch
        {
            "loading" => SceneKind.Loading,
            "lobby" => SceneKind.Lobby,
            "deviceselect" or "device_select" or "device-select" => SceneKind.DeviceSelect,
            "traderequest" or "trade_request" or "trade-request" => SceneKind.TradeRequest,
            "tradewindow" or "trade_window" or "trade-window" or "trade" => SceneKind.TradeWindow,
            "inventory" => SceneKind.Inventory,
            "disconnect" => SceneKind.Disconnect,
            _ => SceneKind.Unknown,
        };
    }

    /// <summary>
    /// Collapse newlines/spaces so wrapped sidebar copy still matches. Do not use a bare
    /// "trade request" substring — that hits the lobby setting "Trade Requests: ON".
    /// </summary>
    private static string NormalizeOcr(string ocr) =>
        string.Join(' ', ocr.ToLowerInvariant().Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));

    private static bool IsTradeRequestOcr(string text)
    {
        if (OcrFuzzy.ContainsPhrase(text, "sent you a trade")
            || OcrFuzzy.ContainsPhrase(text, "new trade request")
            || OcrFuzzy.ContainsPhrase(text, "trade request from")
            || OcrFuzzy.ContainsPhrase(text, "wants to trade"))
            return true;

        return OcrFuzzy.ContainsPhrase(text, "accept")
            && OcrFuzzy.ContainsPhrase(text, "decline")
            && !OcrFuzzy.ContainsPhrase(text, "offer");
    }

    private static bool IsTradeWindowOcr(string text) =>
        OcrFuzzy.ContainsPhrase(text, "their offer")
        || OcrFuzzy.ContainsPhrase(text, "your offer")
        || (OcrFuzzy.ContainsPhrase(text, "accept")
            && OcrFuzzy.ContainsPhrase(text, "decline")
            && OcrFuzzy.ContainsPhrase(text, "offer"));

    private static bool IsLobbyOcr(string text) =>
        (OcrFuzzy.ContainsPhrase(text, "server") && OcrFuzzy.ContainsPhrase(text, "modes"))
        || (OcrFuzzy.ContainsPhrase(text, "trade requests") && OcrFuzzy.ContainsPhrase(text, "click on a player"))
        || OcrFuzzy.ContainsPhrase(text, "waiting for your turn");

    private static SceneKind ReadMarker(RgbImage frame)
    {
        var barH = Math.Min(16, frame.Height / 8);
        var crop = frame.Crop(0, 0, frame.Width, barH);
        if (!IsSolidStamp(crop))
            return SceneKind.Unknown;
        var (r, g, b) = crop.AverageColor();
        foreach (var marker in MarkerColors)
        {
            if (Distance(r, g, b, marker.R, marker.G, marker.B) < 40)
                return marker.Kind;
        }

        return SceneKind.Unknown;
    }

    /// <summary>
    /// StampMarker FillRect is one color. Live HUD / WGC chrome is mixed — do not treat
    /// an average that happens to land near yellow or blue as a test stamp.
    /// </summary>
    private static bool IsSolidStamp(RgbImage crop)
    {
        const int maxSpread = 24;
        byte minR = 255, minG = 255, minB = 255;
        byte maxR = 0, maxG = 0, maxB = 0;
        var pixels = crop.Width * crop.Height;
        var bgra = crop.Bgra;
        for (var i = 0; i < pixels; i++)
        {
            var o = i * 4;
            var b = bgra[o];
            var g = bgra[o + 1];
            var r = bgra[o + 2];
            if (r < minR) minR = r;
            if (g < minG) minG = g;
            if (b < minB) minB = b;
            if (r > maxR) maxR = r;
            if (g > maxG) maxG = g;
            if (b > maxB) maxB = b;
            if (maxR - minR > maxSpread || maxG - minG > maxSpread || maxB - minB > maxSpread)
                return false;
        }

        return pixels > 0;
    }

    private static int Distance(byte r, byte g, byte b, byte r2, byte g2, byte b2)
    {
        var dr = r - r2;
        var dg = g - g2;
        var db = b - b2;
        return (int)Math.Sqrt(dr * dr + dg * dg + db * db);
    }
}
