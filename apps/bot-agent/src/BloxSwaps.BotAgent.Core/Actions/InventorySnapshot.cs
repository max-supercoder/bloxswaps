using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Core.Actions;

/// <summary>
/// Post-window inventory snapshot that replaces Lua's settlement journal.
/// Nest cancel-settlement / complete paths consume get_user_inventory + gameData.
/// </summary>
public static class InventorySnapshot
{
    public static IReadOnlyList<InventoryItemDto> FromSlots(IEnumerable<SlotMatch> slots)
    {
        var map = new Dictionary<string, InventoryItemDto>(StringComparer.OrdinalIgnoreCase);
        foreach (var slot in slots)
        {
            if (slot.Empty || !slot.Agreed || string.IsNullOrWhiteSpace(slot.InGameName))
                continue;
            var key = slot.InGameName + ":" + (slot.Category ?? "");
            if (map.TryGetValue(key, out var existing))
                existing.Quantity += 1;
            else
            {
                map[key] = new InventoryItemDto
                {
                    InGameName = slot.InGameName,
                    Type = slot.Category ?? "Weapons",
                    Quantity = 1,
                };
            }
        }

        return map.Values.ToArray();
    }

    public static IReadOnlyList<InventoryItemDto> FromGrid(
        RgbImage frame,
        UiLayout layout,
        IReadOnlyList<HashedCatalogItem> catalog,
        IReadOnlyDictionary<SlotMatcher.SlotKey, string> ocrByCell)
    {
        var matches = new List<SlotMatch>();
        for (var i = 0; i < layout.InventoryGrid.Count; i++)
        {
            var crop = SlotMatcher.CropNormalized(frame, layout.InventoryGrid[i]);
            ocrByCell.TryGetValue(new SlotMatcher.SlotKey(SlotSide.Bot, i), out var ocr);
            matches.Add(SlotMatcher.MatchCrop(i, SlotSide.Bot, crop, catalog, ocr));
        }

        return FromSlots(matches);
    }

    public static bool ItemsMoved(
        IReadOnlyList<InventoryItemDto> before,
        IReadOnlyList<InventoryItemDto> after)
    {
        return !SameMultiset(before, after);
    }

    private static bool SameMultiset(
        IReadOnlyList<InventoryItemDto> left,
        IReadOnlyList<InventoryItemDto> right)
    {
        if (left.Count != right.Count)
            return false;
        var a = left.OrderBy(i => i.InGameName, StringComparer.OrdinalIgnoreCase)
            .ThenBy(i => i.Type, StringComparer.OrdinalIgnoreCase)
            .ThenBy(i => i.Quantity);
        var b = right.OrderBy(i => i.InGameName, StringComparer.OrdinalIgnoreCase)
            .ThenBy(i => i.Type, StringComparer.OrdinalIgnoreCase)
            .ThenBy(i => i.Quantity);
        return a.Zip(b, (x, y) =>
            x.InGameName == y.InGameName && x.Type == y.Type && x.Quantity == y.Quantity).All(eq => eq);
    }
}
