using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core;

namespace BloxSwaps.BotAgent.Core.Vision;

public sealed class SearchUiState
{
    public string Text { get; init; } = "";

    public bool LooksEmpty { get; init; }

    public bool LooksFilled { get; init; }
}

/// <summary>
/// Trade-window left search field. Placeholder "SEARCH" means the filter reset after an add.
/// </summary>
public static class InventorySearchUi
{
    public static SearchUiState Read(IOcrReader ocr, RgbImage frame, UiLayout layout, string? query)
    {
        var text = LayoutOcr.Read(ocr, frame, layout.InventorySearchRegion).Text.Trim();
        var placeholder = string.IsNullOrWhiteSpace(text)
            || OcrFuzzy.Hits(text, "SEARCH")
            || OcrFuzzy.ContainsPhrase(text, "search");
        var filled = !string.IsNullOrWhiteSpace(query) && OcrFuzzy.ContainsPhrase(text, query);
        if (filled)
            placeholder = false;
        return new SearchUiState
        {
            Text = text,
            LooksEmpty = placeholder,
            LooksFilled = filled,
        };
    }
}
