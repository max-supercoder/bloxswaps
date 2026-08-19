using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core;
using BloxSwaps.BotAgent.Core.Actions;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Tests;

public class InventorySnapshotTests
{
    [Fact]
    public void Snapshot_groups_agreed_slots_into_ItemsMap_shape()
    {
        var items = InventorySnapshot.FromSlots(
        [
            new SlotMatch { Index = 0, Side = SlotSide.Bot, Agreed = true, InGameName = "Shadow", Category = "Weapons", Empty = false },
            new SlotMatch { Index = 1, Side = SlotSide.Bot, Agreed = true, InGameName = "Shadow", Category = "Weapons", Empty = false },
            new SlotMatch { Index = 2, Side = SlotSide.Bot, Agreed = false, InGameName = "Luger", Category = "Weapons", Empty = false },
        ]);
        var shadow = Assert.Single(items);
        Assert.Equal("Shadow", shadow.InGameName);
        Assert.Equal("Weapons", shadow.Type);
        Assert.Equal(2, shadow.Quantity);
    }

    [Fact]
    public void ItemsMoved_detects_settlement_without_a_journal()
    {
        var before = new[] { new InventoryItemDto { InGameName = "Shadow", Type = "Weapons", Quantity = 2 } };
        var afterSame = new[] { new InventoryItemDto { InGameName = "Shadow", Type = "Weapons", Quantity = 2 } };
        var afterMoved = new[] { new InventoryItemDto { InGameName = "Shadow", Type = "Weapons", Quantity = 1 } };
        Assert.False(InventorySnapshot.ItemsMoved(before, afterSame));
        Assert.True(InventorySnapshot.ItemsMoved(before, afterMoved));
    }
}
