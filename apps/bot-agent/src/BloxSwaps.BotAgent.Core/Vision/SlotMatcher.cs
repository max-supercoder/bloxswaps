using BloxSwaps.BotAgent.Contracts;

namespace BloxSwaps.BotAgent.Core.Vision;

public sealed class HashedCatalogItem
{
    public string? Id { get; init; }

    public required string InGameName { get; init; }

    public required string DisplayName { get; init; }

    public required string Type { get; init; }

    public required ulong Hash { get; init; }
}

public sealed class SlotMatch
{
    public required int Index { get; init; }

    public required SlotSide Side { get; init; }

    public bool Empty { get; init; }

    public string? InGameName { get; init; }

    public string? Category { get; init; }

    public string? OcrName { get; init; }

    public ulong? IconHash { get; init; }

    public bool Agreed { get; init; }

    public string? DisagreeReason { get; init; }

    public RgbImage? Crop { get; init; }

    public int StackCount { get; init; } = 1;
}

public sealed class SlotMatchResult
{
    public required IReadOnlyList<SlotMatch> UserSlots { get; init; }

    public required IReadOnlyList<SlotMatch> BotSlots { get; init; }

    public bool AllAgreed => UserSlots.Concat(BotSlots).All(s => s.Empty || s.Agreed);

    public IEnumerable<SlotMatch> Disagreements =>
        UserSlots.Concat(BotSlots).Where(s => !s.Empty && !s.Agreed);

    public IReadOnlyList<TradeItemDto> UserItems => ToTradeItems(UserSlots);

    public IReadOnlyList<TradeItemDto> BotItems => ToTradeItems(BotSlots);

    private static IReadOnlyList<TradeItemDto> ToTradeItems(IEnumerable<SlotMatch> slots)
    {
        var grouped = new Dictionary<string, TradeItemDto>(StringComparer.OrdinalIgnoreCase);
        foreach (var slot in slots)
        {
            if (slot.Empty || !slot.Agreed || string.IsNullOrWhiteSpace(slot.InGameName))
                continue;
            var key = slot.InGameName + ":" + (slot.Category ?? "");
            if (grouped.TryGetValue(key, out var existing))
                existing.Quantity += 1;
            else
            {
                grouped[key] = new TradeItemDto
                {
                    Name = slot.InGameName,
                    Quantity = 1,
                    Category = slot.Category ?? "Weapons",
                };
            }
        }

        return grouped.Values.ToArray();
    }
}

public static class SlotMatcher
{
    public static SlotMatchResult Match(
        RgbImage frame,
        UiLayout layout,
        IReadOnlyList<HashedCatalogItem> catalog,
        IReadOnlyDictionary<SlotKey, string> ocrBySlot)
    {
        return new SlotMatchResult
        {
            UserSlots = MatchSide(frame, layout.UserSlots, SlotSide.User, catalog, ocrBySlot),
            BotSlots = MatchSide(frame, layout.BotSlots, SlotSide.Bot, catalog, ocrBySlot),
        };
    }

    public static bool ImageMatches(SlotMatch slot, HashedCatalogItem wanted)
    {
        if (slot.Empty || slot.IconHash is null)
            return false;
        return PerceptualHash.Hamming(slot.IconHash.Value, wanted.Hash) <= PerceptualHash.AgreeDistance;
    }

    public static HashedCatalogItem? FindCatalogItem(
        IReadOnlyList<HashedCatalogItem> catalog,
        string name,
        string? category = null,
        string? itemId = null)
    {
        if (!string.IsNullOrWhiteSpace(itemId))
        {
            var byId = catalog.FirstOrDefault(c =>
                string.Equals(c.Id, itemId, StringComparison.OrdinalIgnoreCase));
            if (byId is not null)
                return byId;
        }

        var named = catalog.Where(c =>
            OcrFuzzy.Hits(c.InGameName, name) || OcrFuzzy.Hits(c.DisplayName, name)).ToList();
        if (named.Count == 0)
            return null;
        if (!string.IsNullOrWhiteSpace(category))
        {
            var typed = named.Where(c =>
                string.Equals(c.Type, category, StringComparison.OrdinalIgnoreCase)).ToList();
            if (typed.Count > 0)
                return typed[0];
        }

        // Ambiguous names resolve to the first fuzzy hit; per-icon disambiguation
        // happens upstream via perceptual hash (see MatchCrop / ImageMatches).
        return named[0];
    }

    public static bool NamesAgree(string? catalogName, string? displayName, string? ocrName)
    {
        if (string.IsNullOrWhiteSpace(ocrName))
            return false;
        var ocr = Normalize(ocrName);
        if (ocr.Length < 2)
            return false;
        if (!string.IsNullOrWhiteSpace(catalogName) && OcrFuzzy.Hits(ocrName, catalogName))
            return true;
        if (!string.IsNullOrWhiteSpace(displayName) && OcrFuzzy.Hits(ocrName, displayName))
            return true;
        if (!string.IsNullOrWhiteSpace(catalogName) && Normalize(catalogName).Contains(ocr))
            return true;
        if (!string.IsNullOrWhiteSpace(ocr) && !string.IsNullOrWhiteSpace(catalogName) && ocr.Contains(Normalize(catalogName)))
            return true;
        return false;
    }

    public readonly record struct SlotKey(SlotSide Side, int Index);

    private static List<SlotMatch> MatchSide(
        RgbImage frame,
        IReadOnlyList<NormalizedRect> rects,
        SlotSide side,
        IReadOnlyList<HashedCatalogItem> catalog,
        IReadOnlyDictionary<SlotKey, string> ocrBySlot)
    {
        var results = new List<SlotMatch>(rects.Count);
        for (var i = 0; i < rects.Count; i++)
        {
            var rect = rects[i];
            var crop = CropNormalized(frame, rect);
            ocrBySlot.TryGetValue(new SlotKey(side, i), out var ocr);
            results.Add(MatchCrop(i, side, crop, catalog, ocr));
        }

        return results;
    }

    public static SlotMatch MatchCrop(
        int index,
        SlotSide side,
        RgbImage crop,
        IReadOnlyList<HashedCatalogItem> catalog,
        string? ocrName)
    {
        if (IsEmptySlot(crop))
        {
            return new SlotMatch
            {
                Index = index,
                Side = side,
                Empty = true,
                Agreed = true,
                OcrName = ocrName,
                Crop = crop,
            };
        }

        var hash = PerceptualHash.Compute(crop);
        HashedCatalogItem? best = null;
        var bestDistance = int.MaxValue;
        foreach (var item in catalog)
        {
            var distance = PerceptualHash.Hamming(hash, item.Hash);
            if (distance < bestDistance)
            {
                bestDistance = distance;
                best = item;
            }
        }

        if (best is null || bestDistance > PerceptualHash.AgreeDistance)
        {
            return new SlotMatch
            {
                Index = index,
                Side = side,
                Empty = false,
                IconHash = hash,
                OcrName = ocrName,
                Agreed = false,
                DisagreeReason = "no catalog icon within hash distance",
                Crop = crop,
            };
        }

        var agreed = NamesAgree(best.InGameName, best.DisplayName, ocrName);
        return new SlotMatch
        {
            Index = index,
            Side = side,
            Empty = false,
            InGameName = best.InGameName,
            Category = best.Type,
            OcrName = ocrName,
            IconHash = hash,
            Agreed = agreed,
            DisagreeReason = agreed ? null : $"icon={best.InGameName} ocr={ocrName}",
            Crop = crop,
        };
    }

    /// <summary>
    /// Empty MM2 slot = a flat near-black (or blown-out) panel. A dark item icon still has
    /// edges/highlights, so extreme average luma alone is not enough — require flatness too,
    /// otherwise a dark icon is silently dropped and a wrong trade can reach AllAgreed.
    /// </summary>
    public static bool IsEmptySlot(RgbImage crop)
    {
        var (mean, stdDev) = LumaStats(crop);
        return (mean < 28 || mean > 235) && stdDev < 14;
    }

    private static (double Mean, double StdDev) LumaStats(RgbImage crop)
    {
        var pixels = crop.Width * crop.Height;
        double sum = 0, sumSq = 0;
        for (var i = 0; i < pixels; i++)
        {
            var o = i * 4;
            double luma = (crop.Bgra[o + 2] * 3 + crop.Bgra[o + 1] * 6 + crop.Bgra[o]) / 10.0;
            sum += luma;
            sumSq += luma * luma;
        }

        var mean = sum / pixels;
        var variance = Math.Max(0, sumSq / pixels - mean * mean);
        return (mean, Math.Sqrt(variance));
    }

    public static RgbImage CropNormalized(RgbImage frame, NormalizedRect rect)
    {
        var x = (int)Math.Round(rect.X * frame.Width);
        var y = (int)Math.Round(rect.Y * frame.Height);
        var w = Math.Max(1, (int)Math.Round(rect.W * frame.Width));
        var h = Math.Max(1, (int)Math.Round(rect.H * frame.Height));
        return frame.Crop(x, y, w, h);
    }

    public static string Normalize(string value)
    {
        var chars = value.Where(char.IsLetterOrDigit).ToArray();
        return new string(chars).ToLowerInvariant();
    }
}
