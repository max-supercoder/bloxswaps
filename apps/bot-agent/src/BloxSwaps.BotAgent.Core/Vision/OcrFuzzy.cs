namespace BloxSwaps.BotAgent.Core.Vision;

/// <summary>
/// Fuzzy OCR matching. Never require <c>ocrText == "Accept"</c>.
/// ~80% similar (Levenshtein) counts as a hit for labels and catalog names.
/// </summary>
public static class OcrFuzzy
{
    public const double MinRatio = 0.80;

    public static string Compact(string text)
    {
        Span<char> buf = stackalloc char[text.Length];
        var n = 0;
        foreach (var ch in text)
        {
            if (ch is >= 'A' and <= 'Z')
                buf[n++] = (char)(ch + 32);
            else if (ch is >= 'a' and <= 'z' || ch is >= '0' and <= '9')
                buf[n++] = ch;
        }

        return n == 0 ? "" : new string(buf[..n]);
    }

    public static double Similarity(string a, string b)
    {
        if (a.Length == 0 && b.Length == 0)
            return 1;
        var max = Math.Max(a.Length, b.Length);
        if (max == 0)
            return 1;
        return 1.0 - Levenshtein(a, b) / (double)max;
    }

    public static bool Hits(string raw, string label) =>
        Similarity(Compact(raw), Compact(label)) >= MinRatio
        || OcrButtonLocator.Score(raw, label) > 0;

    /// <summary>
    /// Phrase or keyword present in OCR with ~80% similarity (handles <c>Acce t</c>, <c>requst</c>).
    /// Token windows, not character sliding — otherwise "Trade Requests" false-hits "new trade request".
    /// </summary>
    public static bool ContainsPhrase(string haystack, string needle)
    {
        var n = Compact(needle);
        if (n.Length == 0)
            return false;
        if (Compact(haystack).Contains(n, StringComparison.Ordinal))
            return true;

        var hayTokens = Tokens(haystack);
        var needleTokens = Tokens(needle);
        if (hayTokens.Count == 0)
            return false;

        var want = Math.Max(1, needleTokens.Count);
        var minLen = Math.Max(1, want - 1);
        var maxLen = want + 1;
        for (var len = minLen; len <= maxLen; len++)
        {
            for (var i = 0; i + len <= hayTokens.Count; i++)
            {
                var window = Compact(string.Concat(hayTokens.Skip(i).Take(len)));
                var needed = n.Length >= 10 ? 0.85 : MinRatio;
                if (Similarity(window, n) >= needed)
                    return true;
            }
        }

        return false;
    }

    private static List<string> Tokens(string text)
    {
        var tokens = new List<string>();
        var current = new char[text.Length];
        var n = 0;
        foreach (var ch in text)
        {
            var isWord = ch is >= 'A' and <= 'Z' || ch is >= 'a' and <= 'z' || ch is >= '0' and <= '9';
            if (isWord)
            {
                current[n++] = ch is >= 'A' and <= 'Z' ? (char)(ch + 32) : ch;
                continue;
            }

            if (n > 0)
            {
                tokens.Add(new string(current, 0, n));
                n = 0;
            }
        }

        if (n > 0)
            tokens.Add(new string(current, 0, n));
        return tokens;
    }

    public static int Levenshtein(string a, string b)
    {
        var n = a.Length;
        var m = b.Length;
        var prev = new int[m + 1];
        var cur = new int[m + 1];
        for (var j = 0; j <= m; j++)
            prev[j] = j;
        for (var i = 1; i <= n; i++)
        {
            cur[0] = i;
            for (var j = 1; j <= m; j++)
            {
                var cost = a[i - 1] == b[j - 1] ? 0 : 1;
                cur[j] = Math.Min(Math.Min(cur[j - 1] + 1, prev[j] + 1), prev[j - 1] + cost);
            }

            (prev, cur) = (cur, prev);
        }

        return prev[m];
    }
}
