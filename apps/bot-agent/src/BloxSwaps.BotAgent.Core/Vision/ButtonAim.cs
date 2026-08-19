using BloxSwaps.BotAgent.Contracts;

namespace BloxSwaps.BotAgent.Core.Vision;

public sealed class ButtonAimResult
{
    public required NormalizedPoint Point { get; init; }

    /// <summary>ocr, template, cluster, or layout.</summary>
    public required string Source { get; init; }

    public NormalizedRect? OcrBox { get; init; }

    public NormalizedRect? TemplateBox { get; init; }
}

/// <summary>
/// TradeRequest Accept: compact OCR word → template crop → green/red cluster → tall OCR
/// (upper band) → ui-layout.json. A full sidebar card must not click its centroid.
/// Lobby / Server skip clustering.
/// </summary>
public static class ButtonAim
{
    /// <summary>MM2 Accept is a short pill (~0.03–0.06 of frame height), not the whole card.</summary>
    public const double MaxButtonLikeHeight = 0.06;

    /// <summary>Upper-center of a compact OCR pill (was centroid 0.5). Lab clicks were a hair low.</summary>
    public const double CompactAimFromTop = 0.36;

    /// <summary>~7px at 1280×720. Cluster/template centroids sit on the pill; lift off the bottom edge.</summary>
    public const double ClusterAimLift = 0.010;

    public static ButtonAimResult TradeRequestAccept(
        IReadOnlyList<OcrWordBox> words,
        RgbImage frame,
        ButtonTemplates templates,
        NormalizedPoint layout)
    {
        var ocr = OcrButtonLocator.FindWord(
            words,
            "accept",
            minX: OcrButtonLocator.TradeRequestMinX);
        var template = TemplateMatcher.Find(
            frame,
            templates.TradeRequestAccept,
            "trade_request_accept",
            TemplateMatcher.TradeRequestRight);
        NormalizedPoint? cluster = null;
        if (TradeRequestButtons.TryLocate(frame, out var located, out _))
            cluster = located;

        var ocrButtonLike = ocr is not null && IsButtonLike(ocr.Box);
        string source;
        NormalizedPoint point;
        if (ocrButtonLike)
        {
            source = "ocr";
            point = AimPoint(ocr!.Box);
        }
        else if (template is not null)
        {
            source = "template";
            point = Lift(template.Centroid);
        }
        else if (cluster is not null)
        {
            source = "cluster";
            point = Lift(cluster);
        }
        else if (ocr is not null)
        {
            source = "ocr";
            point = AimPoint(ocr.Box);
        }
        else
        {
            source = "layout";
            point = layout;
        }

        return new ButtonAimResult
        {
            Point = point,
            Source = source,
            OcrBox = ocr?.Box,
            TemplateBox = template?.Box,
        };
    }

    public static bool IsButtonLike(NormalizedRect box)
    {
        if (box.H is <= 0 or > MaxButtonLikeHeight || box.W < 0.02)
            return false;
        return box.W / box.H >= 1.2;
    }

    /// <summary>
    /// Compact OCR: upper-center of the pill (not the centroid). Tall sidebar card: upper band
    /// so the click stays on Accept, not the inventory / card body under the button.
    /// </summary>
    public static NormalizedPoint AimPoint(NormalizedRect box)
    {
        var x = box.X + box.W * 0.5;
        if (IsButtonLike(box))
            return new NormalizedPoint { X = x, Y = box.Y + box.H * CompactAimFromTop };

        var y = box.Y + Math.Min(box.H * 0.18, 0.022);
        return new NormalizedPoint { X = x, Y = y };
    }

    private static NormalizedPoint Lift(NormalizedPoint point) =>
        new() { X = point.X, Y = Math.Max(0, point.Y - ClusterAimLift) };

    public static ButtonAimResult LobbyMode(
        IReadOnlyList<OcrWordBox> words,
        RgbImage frame,
        ButtonTemplates templates,
        NormalizedPoint layout)
    {
        var ocr = OcrButtonLocator.FindWord(
            words,
            "lobby",
            minX: 0.25,
            maxX: 0.70,
            minY: 0.35,
            maxY: 0.80,
            preferNear: layout);
        var template = TemplateMatcher.Find(
            frame,
            templates.LobbyMode,
            "lobby_mode",
            TemplateMatcher.LobbyModePanel);
        return Pick(ocr, template, layout);
    }

    public static ButtonAimResult Server(
        IReadOnlyList<OcrWordBox> words,
        RgbImage frame,
        ButtonTemplates templates,
        NormalizedPoint layout)
    {
        var ocr = OcrButtonLocator.FindWord(
            words,
            "server",
            minX: 0.00,
            maxX: 0.20,
            minY: 0.88,
            preferNear: layout);
        var template = TemplateMatcher.Find(
            frame,
            templates.Server,
            "server",
            TemplateMatcher.ServerHud);
        return Pick(ocr, template, layout);
    }

    private static ButtonAimResult Pick(OcrWordBox? ocr, TemplateHit? template, NormalizedPoint layout)
    {
        var source = ocr is not null ? "ocr" : template is not null ? "template" : "layout";
        var point = ocr?.Centroid ?? template?.Centroid ?? layout;
        return new ButtonAimResult
        {
            Point = point,
            Source = source,
            OcrBox = ocr?.Box,
            TemplateBox = template?.Box,
        };
    }
}
