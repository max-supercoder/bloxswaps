using BloxSwaps.BotAgent.Contracts;

namespace BloxSwaps.BotAgent.Core.Vision;

/// <summary>
/// Aim clicks at OCR word boxes (Accept / Decline / Lobby / Server), not the concatenated
/// full-frame string used for scene classify. Fuzzy: <c>Acce t</c> still hits accept.
/// </summary>
public static class OcrButtonLocator
{
    /// <summary>Trade-request sidebar. Skips lobby “Trade Requests: ON” and trade-window Accept.</summary>
    public const double TradeRequestMinX = 0.75;

    public static NormalizedPoint? Find(
        IReadOnlyList<OcrWordBox> words,
        string label,
        double minX = 0,
        double maxX = 1,
        double minY = 0,
        double maxY = 1,
        NormalizedPoint? preferNear = null) =>
        FindWord(words, label, minX, maxX, minY, maxY, preferNear)?.Centroid;

    public static OcrWordBox? FindWord(
        IReadOnlyList<OcrWordBox> words,
        string label,
        double minX = 0,
        double maxX = 1,
        double minY = 0,
        double maxY = 1,
        NormalizedPoint? preferNear = null)
    {
        OcrWordBox? best = null;
        var bestScore = 0;
        var bestDist = double.MaxValue;
        foreach (var word in words)
        {
            var c = word.Centroid;
            if (c.X < minX || c.X > maxX || c.Y < minY || c.Y > maxY)
                continue;
            var score = Score(word.Text, label);
            if (score <= 0)
                continue;
            var dist = preferNear is null
                ? 0
                : Dist2(c, preferNear);
            if (score > bestScore || (score == bestScore && dist < bestDist))
            {
                bestScore = score;
                bestDist = dist;
                best = word;
            }
        }

        return best;
    }

    public static int Score(string raw, string label)
    {
        var word = Normalize(raw);
        var target = Normalize(label);
        if (word.Length < 3 || target.Length < 3)
            return 0;

        var best = 0;
        foreach (var alias in Aliases(target))
        {
            if (word == alias)
            {
                best = Math.Max(best, 100 + alias.Length);
                continue;
            }

            if (alias.StartsWith(word, StringComparison.Ordinal)
                || word.StartsWith(alias, StringComparison.Ordinal))
            {
                best = Math.Max(best, 70 + Math.Min(word.Length, alias.Length));
                continue;
            }

            var dist = OcrFuzzy.Levenshtein(word, alias);
            var maxLen = Math.Max(word.Length, alias.Length);
            if (maxLen == 0)
                continue;
            var ratio = 1.0 - dist / (double)maxLen;
            if (ratio >= OcrFuzzy.MinRatio)
                best = Math.Max(best, (int)(ratio * 100));
            else if (dist > 0 && dist <= 2 && dist * 2 < maxLen)
                best = Math.Max(best, 50 - dist);
        }

        return best;
    }

    private static string[] Aliases(string label) => label switch
    {
        "accept" => ["accept", "acce"],
        "decline" => ["decline", "decl"],
        "lobby" => ["lobby"],
        "server" => ["server"],
        _ => [label],
    };

    private static string Normalize(string text)
    {
        Span<char> buf = stackalloc char[text.Length];
        var n = 0;
        foreach (var ch in text)
        {
            if (ch is >= 'A' and <= 'Z')
                buf[n++] = (char)(ch + 32);
            else if (ch is >= 'a' and <= 'z')
                buf[n++] = ch;
        }

        return n == 0 ? "" : new string(buf[..n]);
    }

    private static double Dist2(NormalizedPoint a, NormalizedPoint b)
    {
        var dx = a.X - b.X;
        var dy = a.Y - b.Y;
        return dx * dx + dy * dy;
    }
}
