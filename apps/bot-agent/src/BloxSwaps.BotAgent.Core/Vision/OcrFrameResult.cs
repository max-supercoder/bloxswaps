using BloxSwaps.BotAgent.Contracts;

namespace BloxSwaps.BotAgent.Core.Vision;

/// <summary>
/// One OCR word with a box in 0–1 of the frame it was read from.
/// WinRT <c>OcrResult.Text</c> is a concatenated string and drops <c>OcrWord.BoundingRect</c>.
/// </summary>
public sealed class OcrWordBox
{
    public required string Text { get; init; }

    public required NormalizedRect Box { get; init; }

    public NormalizedPoint Centroid => new()
    {
        X = Box.X + Box.W * 0.5,
        Y = Box.Y + Box.H * 0.5,
    };
}

public sealed class OcrFrameResult
{
    public string Text { get; init; } = "";

    public IReadOnlyList<OcrWordBox> Words { get; init; } = [];
}
