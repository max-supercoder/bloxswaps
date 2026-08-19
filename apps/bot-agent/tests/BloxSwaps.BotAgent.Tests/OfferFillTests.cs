using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core;
using BloxSwaps.BotAgent.Core.Actions;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Tests;

public class OfferFillPlannerTests
{
    [Fact]
    public void Search_reset_researches_until_quantity_not_inventory_open()
    {
        var layout = new UiLayout();
        var wanted = HashItem("Shadow", UniqueIcon(40, 180, 90));
        var state = new OfferFillState
        {
            Requested = [new TradeItemDto { Name = "Shadow", Quantity = 2, Category = "Weapons" }],
        };
        var now = new DateTimeOffset(2026, 8, 20, 0, 0, 0, TimeSpan.Zero);

        var search = OfferFillPlanner.Next(Ctx(state, layout, now, [wanted], searchFilled: false, grid: EmptyGrid(layout), bot: EmptyBot(layout)));
        Assert.Equal("inventory_search", search.Click!.Name);
        Assert.Equal("Shadow", search.Click.TypeText);
        Assert.DoesNotContain("inventory_open", search.Click.Name, StringComparison.OrdinalIgnoreCase);

        now += TimeSpan.FromMilliseconds(400);
        var gridHit = GridWith(layout, 0, UniqueIcon(40, 180, 90), wanted, "Shadow");
        var click = OfferFillPlanner.Next(Ctx(state, layout, now, [wanted], searchFilled: true, grid: gridHit, bot: EmptyBot(layout)));
        Assert.Equal("inventory_first_slot", click.Click!.Name);
        Assert.Equal(1, click.Click.Repeat);

        now += TimeSpan.FromMilliseconds(300);
        var botOne = BotWith(layout, 0, UniqueIcon(40, 180, 90), wanted, "Shadow");
        var again = OfferFillPlanner.Next(Ctx(state, layout, now, [wanted], searchFilled: false, grid: EmptyGrid(layout), bot: botOne));
        Assert.Equal("inventory_search", again.Click!.Name);
        Assert.Equal("Shadow", again.Click.TypeText);
        Assert.DoesNotContain("inventory_open", again.Log, StringComparison.OrdinalIgnoreCase);

        now += TimeSpan.FromMilliseconds(400);
        var click2 = OfferFillPlanner.Next(Ctx(state, layout, now, [wanted], searchFilled: true, grid: gridHit, bot: botOne));
        Assert.Equal("inventory_first_slot", click2.Click!.Name);

        now += TimeSpan.FromMilliseconds(300);
        var botTwo = BotWith(layout, 0, UniqueIcon(40, 180, 90), wanted, "Shadow", extraIndex: 1);
        var done = OfferFillPlanner.Next(Ctx(state, layout, now, [wanted], searchFilled: false, grid: EmptyGrid(layout), bot: botTwo));
        Assert.Null(done.Click);
        Assert.True(done.Done);
    }

    [Fact]
    public void Does_not_click_a_same_name_slot_whose_image_is_the_other_variant()
    {
        var layout = new UiLayout();
        var knifeA = HashItem("Default Knife", UniqueIcon(200, 40, 40), id: "id-a");
        var knifeB = HashItem("Default Knife", UniqueIcon(40, 40, 200), id: "id-b", type: "Chroma");
        var state = new OfferFillState
        {
            Requested = [new TradeItemDto { Name = "Default Knife", Quantity = 1, Category = "Weapons" }],
        };
        var now = new DateTimeOffset(2026, 8, 20, 0, 0, 0, TimeSpan.Zero);
        OfferFillPlanner.Next(Ctx(state, layout, now, [knifeA, knifeB], searchFilled: false, grid: EmptyGrid(layout), bot: EmptyBot(layout)));

        now += TimeSpan.FromMilliseconds(400);
        var wrongGrid = GridWith(layout, 0, UniqueIcon(40, 40, 200), knifeB, "Default Knife");
        var skip = OfferFillPlanner.Next(Ctx(state, layout, now, [knifeA, knifeB], searchFilled: true, grid: wrongGrid, bot: EmptyBot(layout)));
        Assert.Null(skip.Click);
        Assert.DoesNotContain("inventory_first_slot", skip.Log, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("image", skip.Log, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void Idle_ticks_emit_no_click()
    {
        var layout = new UiLayout();
        var state = new OfferFillState { Requested = [] };
        var step = OfferFillPlanner.Next(Ctx(
            state,
            layout,
            DateTimeOffset.UtcNow,
            [],
            searchFilled: false,
            grid: EmptyGrid(layout),
            bot: EmptyBot(layout)));
        Assert.Null(step.Click);
        Assert.True(step.Done);
    }

    private static OfferFillContext Ctx(
        OfferFillState state,
        UiLayout layout,
        DateTimeOffset now,
        IReadOnlyList<HashedCatalogItem> catalog,
        bool searchFilled,
        IReadOnlyList<SlotMatch> grid,
        IReadOnlyList<SlotMatch> bot) =>
        new()
        {
            State = state,
            Layout = layout,
            Now = now,
            Catalog = catalog,
            SearchLooksEmpty = !searchFilled,
            SearchLooksFilled = searchFilled,
            GridSlots = grid,
            BotSlots = bot,
        };

    private static List<SlotMatch> EmptyGrid(UiLayout layout) =>
        Enumerable.Range(0, layout.InventoryGrid.Count)
            .Select(i => new SlotMatch { Index = i, Side = SlotSide.Bot, Empty = true, Agreed = true })
            .ToList();

    private static List<SlotMatch> EmptyBot(UiLayout layout) =>
        Enumerable.Range(0, layout.BotSlots.Count)
            .Select(i => new SlotMatch { Index = i, Side = SlotSide.Bot, Empty = true, Agreed = true })
            .ToList();

    private static List<SlotMatch> GridWith(
        UiLayout layout,
        int index,
        RgbImage icon,
        HashedCatalogItem item,
        string ocr)
    {
        var list = EmptyGrid(layout);
        list[index] = Filled(index, icon, item, ocr);
        return list;
    }

    private static List<SlotMatch> BotWith(
        UiLayout layout,
        int index,
        RgbImage icon,
        HashedCatalogItem item,
        string ocr,
        int extraIndex = -1)
    {
        var list = EmptyBot(layout);
        list[index] = Filled(index, icon, item, ocr);
        if (extraIndex >= 0)
            list[extraIndex] = Filled(extraIndex, icon, item, ocr);
        return list;
    }

    private static SlotMatch Filled(int index, RgbImage icon, HashedCatalogItem item, string ocr) =>
        new()
        {
            Index = index,
            Side = SlotSide.Bot,
            Empty = false,
            Agreed = true,
            InGameName = item.InGameName,
            Category = item.Type,
            OcrName = ocr,
            IconHash = PerceptualHash.Compute(icon),
            Crop = icon,
        };

    private static HashedCatalogItem HashItem(string name, RgbImage icon, string? id = null, string type = "Weapons") =>
        new()
        {
            Id = id,
            InGameName = name,
            DisplayName = name,
            Type = type,
            Hash = PerceptualHash.Compute(icon),
        };

    private static RgbImage UniqueIcon(byte r, byte g, byte b)
    {
        var image = RgbImage.Solid(64, 64, r, g, b);
        image.FillRect(8, 8, 20, 20, (byte)(255 - r), g, b);
        image.FillRect(30, 30, 18, 18, r, (byte)(255 - g), b);
        return image;
    }
}

public class OfferFillVisionLoopTests
{
    [Fact]
    public async Task Vision_loop_researches_after_search_reset_and_stops_at_quantity()
    {
        var layout = new UiLayout();
        var icon = UniqueIcon(40, 180, 90);
        var catalog = new[]
        {
            new HashedCatalogItem
            {
                InGameName = "Shadow",
                DisplayName = "Shadow",
                Type = "Weapons",
                Hash = PerceptualHash.Compute(icon),
            },
        };
        var clock = new ManualTime();
        var ocr = new ScriptOcr { Text = "SEARCH" };
        var loop = new VisionLoop("1", layout, catalog, Path.GetTempPath(), ocr, new FixedUserIds(), clock);
        loop.State.TradeStartedSent = true;
        loop.State.UserId = "9";
        loop.State.Username = "canc2087";
        loop.BeginOfferFill([new TradeItemDto { Name = "Shadow", Quantity = 2, Category = "Weapons" }]);

        var frame = Stamp(layout);
        var first = await loop.TickAsync(frame);
        Assert.Equal("inventory_search", Assert.Single(first.AutoClicks).Name);
        Assert.Equal("Shadow", first.AutoClicks[0].TypeText);
        Assert.DoesNotContain(first.AutoClicks, c => c.Name.Contains("inventory_open", StringComparison.OrdinalIgnoreCase));

        clock.Advance(TimeSpan.FromMilliseconds(400));
        ocr.Text = "Shadow";
        Paint(frame, layout.InventoryGrid[0], icon);
        var click = await loop.TickAsync(frame);
        Assert.Equal("inventory_first_slot", Assert.Single(click.AutoClicks).Name);
        Assert.Equal(1, click.AutoClicks[0].Repeat);

        clock.Advance(TimeSpan.FromMilliseconds(300));
        ocr.Text = "SEARCH";
        frame = Stamp(layout);
        Paint(frame, layout.BotSlots[0], icon);
        var reset = await loop.TickAsync(frame);
        Assert.Equal("inventory_search", Assert.Single(reset.AutoClicks).Name);
        Assert.DoesNotContain(reset.AutoClicks, c => c.Name.Contains("inventory_open", StringComparison.OrdinalIgnoreCase));

        clock.Advance(TimeSpan.FromMilliseconds(400));
        ocr.Text = "Shadow";
        Paint(frame, layout.InventoryGrid[0], icon);
        Assert.Equal("inventory_first_slot", Assert.Single((await loop.TickAsync(frame)).AutoClicks).Name);

        clock.Advance(TimeSpan.FromMilliseconds(300));
        ocr.Text = "SEARCH";
        frame = Stamp(layout);
        Paint(frame, layout.BotSlots[0], icon);
        Paint(frame, layout.BotSlots[1], icon);
        var done = await loop.TickAsync(frame);
        Assert.Empty(done.AutoClicks);
        Assert.Contains("done", done.OfferFillLog ?? "", StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Idle_trade_window_without_offer_list_does_not_move_cursor()
    {
        var loop = new VisionLoop("1", new UiLayout(), [], Path.GetTempPath(), new ScriptOcr(), new FixedUserIds());
        loop.State.TradeStartedSent = true;
        loop.State.UserId = "9";
        var tick = await loop.TickAsync(SceneClassifier.StampMarker(RgbImage.Solid(320, 180, 20, 20, 20), SceneKind.TradeWindow));
        Assert.Empty(tick.AutoClicks);
        Assert.Equal("none", tick.AutoClick);
    }

    private static RgbImage Stamp(UiLayout layout)
    {
        var frame = SceneClassifier.StampMarker(RgbImage.Solid(640, 360, 18, 18, 18), SceneKind.TradeWindow);
        return frame;
    }

    private static void Paint(RgbImage frame, NormalizedRect rect, RgbImage icon)
    {
        var x = (int)Math.Round(rect.X * frame.Width);
        var y = (int)Math.Round(rect.Y * frame.Height);
        var w = Math.Max(1, (int)Math.Round(rect.W * frame.Width));
        var h = Math.Max(1, (int)Math.Round(rect.H * frame.Height));
        frame.Blit(icon.Resize(w, h), x, y);
    }

    private static RgbImage UniqueIcon(byte r, byte g, byte b)
    {
        var image = RgbImage.Solid(64, 64, r, g, b);
        image.FillRect(8, 8, 20, 20, (byte)(255 - r), g, b);
        image.FillRect(30, 30, 18, 18, r, (byte)(255 - g), b);
        return image;
    }

    private sealed class ScriptOcr : IOcrReader
    {
        public string Text { get; set; } = "";

        public string Recognize(RgbImage image) => Text;
    }

    private sealed class FixedUserIds : IUserIdResolver
    {
        public Task<string?> ResolveUserIdAsync(string username, CancellationToken cancellationToken = default) =>
            Task.FromResult<string?>("9");
    }

    private sealed class ManualTime : TimeProvider
    {
        public DateTimeOffset Utc { get; set; } = new(2026, 8, 20, 0, 0, 0, TimeSpan.Zero);

        public override DateTimeOffset GetUtcNow() => Utc;

        public void Advance(TimeSpan delta) => Utc += delta;
    }
}
