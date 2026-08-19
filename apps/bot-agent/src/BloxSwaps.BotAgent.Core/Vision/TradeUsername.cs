namespace BloxSwaps.BotAgent.Core.Vision;

/// <summary>
/// Counterparty name next to THEIR OFFER. Do not invent a username from HUD labels.
/// </summary>
public static class TradeUsername
{
    private static readonly HashSet<string> Labels = new(StringComparer.OrdinalIgnoreCase)
    {
        "their", "your", "offer", "accept", "decline", "weapons", "pets", "search",
        "er", "offe", "trading", "trade",
    };

    public static string? Parse(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
            return null;

        var paren = 0;
        while (true)
        {
            var open = raw.IndexOf('(', paren);
            if (open < 0)
                break;
            var close = raw.IndexOf(')', open + 1);
            if (close < 0)
                break;
            var inner = raw[(open + 1)..close].Trim();
            if (IsUsername(inner))
                return inner;
            paren = close + 1;
        }

        var tokens = raw.Split([' ', '\n', '\t', '\r', ':', '|'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        string? last = null;
        foreach (var token in tokens)
        {
            var cleaned = token.Trim("()[]".ToCharArray());
            if (!IsUsername(cleaned))
                continue;
            last = cleaned;
        }

        return last;
    }

    private static bool IsUsername(string value)
    {
        if (value.Length is < 3 or > 20)
            return false;
        if (Labels.Contains(value))
            return false;
        foreach (var label in Labels)
        {
            if (label.Length >= 3 && label.Contains(value, StringComparison.OrdinalIgnoreCase) && value.Length < label.Length)
                return false;
        }

        var ok = 0;
        foreach (var ch in value)
        {
            if (ch is >= 'A' and <= 'Z' || ch is >= 'a' and <= 'z' || ch is >= '0' and <= '9' || ch == '_')
                ok++;
            else
                return false;
        }

        return ok >= 3;
    }
}
