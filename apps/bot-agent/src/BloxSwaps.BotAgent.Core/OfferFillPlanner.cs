using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core.Actions;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Core;

public enum OfferFillPhase
{
    Search,
    WaitFilter,
    Click,
    Verify,
    Done,
}

public sealed class OfferFillState
{
    public IReadOnlyList<TradeItemDto> Requested { get; init; } = [];

    public int ItemIndex { get; set; }

    public OfferFillPhase Phase { get; set; } = OfferFillPhase.Search;

    public string? LastTyped { get; set; }

    public int QtyBeforeClick { get; set; }

    public int VerifyTicks { get; set; }

    public DateTimeOffset LastActAt { get; set; }

    public bool Done => Phase == OfferFillPhase.Done || ItemIndex >= Requested.Count;
}

public sealed class OfferFillContext
{
    public required OfferFillState State { get; init; }

    public required UiLayout Layout { get; init; }

    public required DateTimeOffset Now { get; init; }

    public IReadOnlyList<HashedCatalogItem> Catalog { get; init; } = [];

    public bool SearchLooksEmpty { get; init; }

    public bool SearchLooksFilled { get; init; }

    public IReadOnlyList<SlotMatch> GridSlots { get; init; } = [];

    public IReadOnlyList<SlotMatch> BotSlots { get; init; } = [];
}

public sealed class OfferFillDecision
{
    public ClickCommand? Click { get; init; }

    public string Log { get; init; } = "";

    public bool Done { get; init; }
}

/// <summary>
/// One Nest <c>add_items_to_trade</c> list. Search → click matching catalog image → if MM2
/// clears search, type again until bot-offer quantity matches. Idle ticks emit no click.
/// </summary>
public static class OfferFillPlanner
{
    public static readonly TimeSpan FilterWait = TimeSpan.FromMilliseconds(1200);

    public static OfferFillDecision Next(OfferFillContext ctx)
    {
        var state = ctx.State;
        if (state.Requested.Count == 0)
        {
            state.Phase = OfferFillPhase.Done;
            return new OfferFillDecision { Done = true, Log = "offer fill done" };
        }

        while (state.ItemIndex < state.Requested.Count)
        {
            var item = state.Requested[state.ItemIndex];
            var wanted = SlotMatcher.FindCatalogItem(ctx.Catalog, item.Name, item.Category, item.ItemId);
            var qty = CountOffered(ctx.BotSlots, wanted, item.Name);
            var need = Math.Max(1, item.Quantity);
            if (qty >= need)
            {
                state.ItemIndex++;
                state.Phase = OfferFillPhase.Search;
                state.LastTyped = null;
                state.VerifyTicks = 0;
                continue;
            }

            var matchIndex = MatchingGridIndex(ctx.GridSlots, wanted, item.Name);

            switch (state.Phase)
            {
                case OfferFillPhase.Search:
                    if (ctx.SearchLooksFilled && matchIndex is not null)
                    {
                        state.Phase = OfferFillPhase.Click;
                        continue;
                    }

                    return SearchClick(state, ctx.Layout, item, qty, need, ctx.Now);

                case OfferFillPhase.WaitFilter:
                    if (matchIndex is not null)
                    {
                        state.Phase = OfferFillPhase.Click;
                        continue;
                    }

                    if (wanted is not null && ctx.SearchLooksFilled)
                        return new OfferFillDecision { Log = $"image mismatch {item.Name} qty={qty}/{need}" };

                    if (ctx.Now - state.LastActAt >= FilterWait)
                        return SearchClick(state, ctx.Layout, item, qty, need, ctx.Now);
                    return new OfferFillDecision { Log = $"wait filter {item.Name} qty={qty}/{need}" };

                case OfferFillPhase.Click:
                    if (matchIndex is null)
                    {
                        if (wanted is not null && ctx.SearchLooksFilled)
                            return new OfferFillDecision { Log = $"image mismatch {item.Name} qty={qty}/{need}" };
                        state.Phase = OfferFillPhase.WaitFilter;
                        continue;
                    }

                    state.QtyBeforeClick = qty;
                    state.VerifyTicks = 0;
                    state.Phase = OfferFillPhase.Verify;
                    state.LastActAt = ctx.Now;
                    return new OfferFillDecision
                    {
                        Click = SlotClick(ctx.Layout, matchIndex.Value),
                        Log = $"click {item.Name} slot={matchIndex} qty={qty}/{need}",
                    };

                case OfferFillPhase.Verify:
                    if (qty > state.QtyBeforeClick)
                    {
                        state.VerifyTicks = 0;
                        if (qty >= need)
                            continue;
                        if (ctx.SearchLooksEmpty)
                        {
                            state.Phase = OfferFillPhase.Search;
                            continue;
                        }

                        if (matchIndex is not null)
                        {
                            state.Phase = OfferFillPhase.Click;
                            continue;
                        }

                        state.Phase = OfferFillPhase.Search;
                        continue;
                    }

                    state.VerifyTicks++;
                    if (ctx.SearchLooksEmpty || state.VerifyTicks >= 3)
                    {
                        state.Phase = OfferFillPhase.Search;
                        state.VerifyTicks = 0;
                        return SearchClick(state, ctx.Layout, item, qty, need, ctx.Now);
                    }

                    return new OfferFillDecision { Log = $"verify {item.Name} qty={qty}/{need}" };

                case OfferFillPhase.Done:
                    return new OfferFillDecision { Done = true, Log = "offer fill done" };
            }
        }

        state.Phase = OfferFillPhase.Done;
        return new OfferFillDecision { Done = true, Log = "offer fill done" };
    }

    public static int CountOffered(
        IReadOnlyList<SlotMatch> botSlots,
        HashedCatalogItem? wanted,
        string name)
    {
        var n = 0;
        foreach (var slot in botSlots)
        {
            if (slot.Empty)
                continue;
            if (wanted is not null && SlotMatcher.ImageMatches(slot, wanted))
            {
                n += Math.Max(1, slot.StackCount);
                continue;
            }

            if (wanted is null
                && (OcrFuzzy.Hits(slot.OcrName ?? "", name) || OcrFuzzy.Hits(slot.InGameName ?? "", name)))
                n += Math.Max(1, slot.StackCount);
        }

        return n;
    }

    public static int? MatchingGridIndex(
        IReadOnlyList<SlotMatch> grid,
        HashedCatalogItem? wanted,
        string name)
    {
        if (wanted is not null)
        {
            var best = -1;
            var bestDist = int.MaxValue;
            for (var i = 0; i < grid.Count; i++)
            {
                var slot = grid[i];
                if (slot.Empty || slot.IconHash is null)
                    continue;
                var dist = PerceptualHash.Hamming(slot.IconHash.Value, wanted.Hash);
                if (dist < bestDist)
                {
                    bestDist = dist;
                    best = i;
                }
            }

            if (best >= 0 && bestDist <= PerceptualHash.AgreeDistance)
                return best;
            return null;
        }

        for (var i = 0; i < grid.Count; i++)
        {
            var slot = grid[i];
            if (slot.Empty)
                continue;
            if (OcrFuzzy.Hits(slot.OcrName ?? "", name) || OcrFuzzy.Hits(slot.InGameName ?? "", name))
                return i;
        }

        return null;
    }

    private static OfferFillDecision SearchClick(
        OfferFillState state,
        UiLayout layout,
        TradeItemDto item,
        int qty,
        int need,
        DateTimeOffset now)
    {
        state.Phase = OfferFillPhase.WaitFilter;
        state.LastTyped = item.Name;
        state.LastActAt = now;
        return new OfferFillDecision
        {
            Click = new ClickCommand
            {
                Name = "inventory_search",
                Point = layout.InventorySearch,
                TypeText = item.Name,
            },
            Log = $"search {item.Name} qty={qty}/{need}",
        };
    }

    private static ClickCommand SlotClick(UiLayout layout, int index)
    {
        var point = layout.InventoryFirstSlot;
        if ((uint)index < (uint)layout.InventoryGrid.Count)
        {
            var rect = layout.InventoryGrid[index];
            point = new NormalizedPoint { X = rect.X + rect.W * 0.5, Y = rect.Y + rect.H * 0.5 };
        }

        return new ClickCommand
        {
            Name = index == 0 ? "inventory_first_slot" : "inventory_slot",
            Point = point,
            Repeat = 1,
        };
    }
}
