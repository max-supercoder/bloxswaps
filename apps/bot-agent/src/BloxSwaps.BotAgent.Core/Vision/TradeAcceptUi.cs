using BloxSwaps.BotAgent.Contracts;

namespace BloxSwaps.BotAgent.Core.Vision;

/// <summary>
/// Trade-window Accept: clickable vs cooldown is the button color (bright green vs gray),
/// not OCR spelling of Accept / Please wait. ARE YOU SURE? after the first click is still OCR
/// on the Accept crop.
/// </summary>
public static class TradeAcceptUi
{
    public enum Look
    {
        Green,
        Gray,
        Unknown,
    }

    public static NormalizedRect SampleRect(UiLayout layout)
    {
        if (layout.AcceptRegion.W > 0 && layout.AcceptRegion.H > 0)
            return layout.AcceptRegion;

        const double w = 100.0 / PlayerClientSize.Width;
        const double h = 50.0 / PlayerClientSize.Height;
        return new NormalizedRect
        {
            X = layout.AcceptTrade.X - w / 2,
            Y = layout.AcceptTrade.Y - h / 2,
            W = w,
            H = h,
        };
    }

    public static Look Classify(RgbImage frame, UiLayout layout)
    {
        var crop = SlotMatcher.CropNormalized(frame, SampleRect(layout));
        var green = 0;
        var gray = 0;
        var n = crop.Width * crop.Height;
        if (n <= 0)
            return Look.Unknown;

        for (var i = 0; i < n; i++)
        {
            var o = i * 4;
            var b = crop.Bgra[o];
            var g = crop.Bgra[o + 1];
            var r = crop.Bgra[o + 2];
            if (IsGreen(r, g, b))
                green++;
            else if (IsGray(r, g, b))
                gray++;
        }

        if (green > n * 0.20 && green >= gray)
            return Look.Green;
        if (gray > n * 0.20)
            return Look.Gray;
        return Look.Unknown;
    }

    public static bool IsReady(RgbImage frame, UiLayout layout) =>
        Classify(frame, layout) == Look.Green;

    public static bool IsCooldown(RgbImage frame, UiLayout layout) =>
        Classify(frame, layout) != Look.Green;

    public static bool IsConfirmPrompt(string ocr) =>
        OcrFuzzy.ContainsPhrase(ocr, "are you sure")
        || OcrFuzzy.ContainsPhrase(ocr, "sure");

    private static bool IsGreen(byte r, byte g, byte b) =>
        g >= 90 && g > r + 25 && g > b + 25 && r < 180;

    private static bool IsGray(byte r, byte g, byte b)
    {
        var max = Math.Max(r, Math.Max(g, b));
        var min = Math.Min(r, Math.Min(g, b));
        return max <= 170 && max - min <= 45;
    }
}
