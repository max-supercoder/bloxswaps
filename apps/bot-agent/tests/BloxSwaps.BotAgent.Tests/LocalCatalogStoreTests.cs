using BloxSwaps.BotAgent.Core;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Tests;

public class LocalCatalogStoreTests
{
    [Fact]
    public void Drop_in_pngs_are_named_by_in_game_name_id_or_slug()
    {
        var dir = Path.Combine(Path.GetTempPath(), "bloxswaps-catalog-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(dir);
        try
        {
            Save(dir, "Nova.png", 200, 40, 40);
            Save(dir, "Default Knife__Weapons.png", 40, 200, 40);
            Save(dir, "clitemid000000000000001.png", 40, 40, 200);

            var items = LocalCatalogStore.LoadPngs(dir);
            Assert.Contains(items, i => i.InGameName == "Nova" && i.Type == "Weapons");
            Assert.Contains(items, i => i.InGameName == "Default Knife" && i.Type == "Weapons");
            Assert.Contains(items, i => i.Id == "clitemid000000000000001");

            var hashed = ItemCatalogHasher.HashCatalog(items, path => File.Exists(path) ? RgbImage.LoadPng(path) : null);
            Assert.Equal(3, hashed.Count);
            Assert.Contains(hashed, h => h.InGameName == "Nova");
        }
        finally
        {
            try { Directory.Delete(dir, true); } catch { /* ignore */ }
        }
    }

    [Fact]
    public void Default_drop_folder_is_fixtures_catalog()
    {
        var dir = LocalCatalogStore.DefaultDirectory();
        Assert.EndsWith(Path.Combine("fixtures", "catalog"), dir);
        Assert.True(Directory.Exists(dir));
    }

    private static void Save(string dir, string name, byte r, byte g, byte b)
    {
        var icon = RgbImage.Solid(32, 32, r, g, b);
        icon.FillRect(4, 4, 10, 10, (byte)(255 - r), g, b);
        icon.SavePng(Path.Combine(dir, name));
    }
}
