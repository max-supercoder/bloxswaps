using System.Text.Json;
using BloxSwaps.BotAgent.Contracts;

namespace BloxSwaps.BotAgent.Core;

public static class FixtureCatalog
{
    public static string FindFixturesRoot(string? start = null)
    {
        var dir = new DirectoryInfo(start ?? AppContext.BaseDirectory);
        while (dir is not null)
        {
            var candidate = Path.Combine(dir.FullName, "fixtures");
            if (Directory.Exists(candidate) && File.Exists(Path.Combine(candidate, "schema.json")))
                return candidate;
            dir = dir.Parent;
        }

        throw new DirectoryNotFoundException("Could not find fixtures/ with schema.json walking up from " + (start ?? AppContext.BaseDirectory));
    }

    public static FixtureExpectation LoadExpectation(string sceneDir)
    {
        var path = Path.Combine(sceneDir, "expected.json");
        var json = File.ReadAllText(path);
        return JsonSerializer.Deserialize<FixtureExpectation>(json, AgentJson.Options)
            ?? throw new InvalidDataException("expected.json deserialized to null: " + path);
    }

    public static IEnumerable<string> SceneDirectories(string fixturesRoot)
    {
        var scenes = Path.Combine(fixturesRoot, "scenes");
        if (!Directory.Exists(scenes))
            yield break;
        foreach (var dir in Directory.GetDirectories(scenes))
            yield return dir;
    }

    public static string? FramePath(string sceneDir)
    {
        foreach (var name in new[] { "frame.png", "placeholder.png" })
        {
            var path = Path.Combine(sceneDir, name);
            if (File.Exists(path))
                return path;
        }

        return Directory.GetFiles(sceneDir, "*.png").FirstOrDefault();
    }
}
