using BloxSwaps.BotAgent.Contracts;

namespace BloxSwaps.BotAgent.Core.Vision;

public static class FrameDump
{
    public static readonly TimeSpan MinInterval = TimeSpan.FromSeconds(5);

    /// <summary>Disagree crops + annotated frames. Overlay PNGs are pruned separately.</summary>
    public const int KeepDumps = 8;

    public static bool ShouldDump(DateTimeOffset lastDumpAt, DateTimeOffset now)
    {
        if (lastDumpAt == default)
            return true;
        return now - lastDumpAt >= MinInterval;
    }

    public static IReadOnlyList<string> DumpDisagreement(
        string debugDir,
        RgbImage frame,
        SlotMatchResult match,
        string? stampSuffix = null)
    {
        Directory.CreateDirectory(debugDir);
        var stamp = DateTime.UtcNow.ToString("yyyyMMdd_HHmmss_fff");
        if (!string.IsNullOrWhiteSpace(stampSuffix))
            stamp += "_" + stampSuffix;
        var written = new List<string>();
        var annotated = frame.Clone();

        foreach (var slot in match.Disagreements)
        {
            var safeOcr = Sanitize(slot.OcrName);
            var safeIcon = Sanitize(slot.InGameName);
            if (slot.Crop is not null)
            {
                var cropPath = Path.Combine(debugDir, $"{stamp}_{slot.Side}_{slot.Index}_icon-{safeIcon}_ocr-{safeOcr}.png");
                slot.Crop.SavePng(cropPath);
                written.Add(cropPath);
            }

            DrawRect(annotated, slot);
        }

        var annotatedPath = Path.Combine(debugDir, $"{stamp}_annotated.png");
        annotated.SavePng(annotatedPath);
        written.Add(annotatedPath);
        return written;
    }

    public static void Prune(string debugDir)
    {
        if (!Directory.Exists(debugDir))
            return;
        var dumps = Directory.GetFiles(debugDir, "*.png")
            .Where(f =>
            {
                var name = Path.GetFileName(f);
                return !string.Equals(name, OverlayDump.LiveFileName, StringComparison.OrdinalIgnoreCase)
                    && !name.EndsWith("_overlay.png", StringComparison.OrdinalIgnoreCase);
            })
            .OrderBy(f => f, StringComparer.Ordinal)
            .ToList();
        while (dumps.Count > KeepDumps)
        {
            try { File.Delete(dumps[0]); }
            catch { /* ignore busy lab files */ }
            dumps.RemoveAt(0);
        }
    }

    private static void DrawRect(RgbImage frame, SlotMatch slot)
    {
        var y = slot.Side == SlotSide.User ? 20 : 40;
        var x = 8 + slot.Index * 12;
        frame.FillRect(x, y, 10, 10, 255, 0, 80);
    }

    private static string Sanitize(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
            return "none";
        var chars = value.Select(ch => char.IsLetterOrDigit(ch) ? ch : '_').Take(24).ToArray();
        return new string(chars);
    }
}

public static class ItemCatalogHasher
{
    public static IReadOnlyList<HashedCatalogItem> HashCatalog(
        IEnumerable<CatalogItem> items,
        Func<string, RgbImage?> loadImage)
    {
        var hashed = new List<HashedCatalogItem>();
        foreach (var item in items)
        {
            var image = loadImage(item.Image);
            if (image is null)
                continue;
            hashed.Add(new HashedCatalogItem
            {
                Id = item.Id,
                InGameName = item.InGameName,
                DisplayName = string.IsNullOrWhiteSpace(item.DisplayName) ? item.InGameName : item.DisplayName,
                Type = string.IsNullOrWhiteSpace(item.Type) ? "Weapons" : item.Type,
                Hash = PerceptualHash.Compute(image),
            });
        }

        return hashed;
    }
}
