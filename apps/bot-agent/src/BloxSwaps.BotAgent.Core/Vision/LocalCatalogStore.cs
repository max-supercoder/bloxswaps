using BloxSwaps.BotAgent.Contracts;

namespace BloxSwaps.BotAgent.Core.Vision;

/// <summary>
/// Drop-in ItemDetails PNGs for slot hashing. Same catalog the agent already uses
/// (bootstrap JSON + BOT_CATALOG_PATH + fixtures/catalog). No second store.
/// </summary>
public static class LocalCatalogStore
{
    public static string DefaultDirectory()
    {
        try
        {
            return Path.Combine(FixtureCatalog.FindFixturesRoot(), "catalog");
        }
        catch (DirectoryNotFoundException)
        {
            return Path.Combine(AppContext.BaseDirectory, "fixtures", "catalog");
        }
    }

    public static IReadOnlyList<CatalogItem> LoadPngs(string directory)
    {
        if (string.IsNullOrWhiteSpace(directory) || !Directory.Exists(directory))
            return [];

        var items = new List<CatalogItem>();
        foreach (var path in Directory.GetFiles(directory, "*.png").OrderBy(p => p, StringComparer.OrdinalIgnoreCase))
        {
            var stem = Path.GetFileNameWithoutExtension(path).Trim();
            if (string.IsNullOrWhiteSpace(stem) || stem.Equals("README", StringComparison.OrdinalIgnoreCase))
                continue;

            string? id = null;
            var inGame = stem;
            var type = "Weapons";
            var split = stem.LastIndexOf("__", StringComparison.Ordinal);
            if (split > 0)
            {
                inGame = stem[..split].Trim();
                type = stem[(split + 2)..].Trim();
                if (string.IsNullOrWhiteSpace(type))
                    type = "Weapons";
            }

            if (LooksLikeItemId(stem))
            {
                id = stem;
                inGame = stem;
            }

            items.Add(new CatalogItem
            {
                Id = id,
                InGameName = inGame.Replace('_', ' ').Trim(),
                DisplayName = inGame.Replace('_', ' ').Trim(),
                Type = type,
                Image = path,
            });
        }

        return items;
    }

    public static IReadOnlyList<CatalogItem> LoadJson(string path)
    {
        if (string.IsNullOrWhiteSpace(path) || !File.Exists(path))
            return [];
        var extra = System.Text.Json.JsonSerializer.Deserialize<List<CatalogItem>>(
            File.ReadAllText(path),
            AgentJson.Options);
        return extra ?? [];
    }

    public static IReadOnlyList<CatalogItem> Merge(params IEnumerable<CatalogItem>[] sources)
    {
        var list = new List<CatalogItem>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var source in sources)
        {
            foreach (var item in source)
            {
                var key = (item.Id ?? "") + "|" + item.InGameName + "|" + item.Type + "|" + item.Image;
                if (!seen.Add(key))
                    continue;
                if (string.IsNullOrWhiteSpace(item.InGameName) && string.IsNullOrWhiteSpace(item.Image))
                    continue;
                list.Add(item);
            }
        }

        return list;
    }

    private static bool LooksLikeItemId(string stem)
    {
        if (stem.Length is < 20 or > 32)
            return false;
        if (stem.Contains(' ') || stem.Contains('_'))
            return false;
        return stem.All(ch => char.IsAsciiLetterOrDigit(ch));
    }
}
