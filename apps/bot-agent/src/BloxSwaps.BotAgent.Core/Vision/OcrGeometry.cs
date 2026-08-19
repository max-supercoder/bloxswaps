using BloxSwaps.BotAgent.Contracts;

namespace BloxSwaps.BotAgent.Core.Vision;

/// <summary>
/// WinRT <c>OcrWord.BoundingRect</c> is pixels of the captured bitmap.
/// Clicks and layout are 0–1 of that same frame, so they survive HWND resize.
/// </summary>
public static class OcrGeometry
{
    public static NormalizedRect FromPixels(
        double x,
        double y,
        double width,
        double height,
        int frameWidth,
        int frameHeight)
    {
        if (frameWidth <= 0 || frameHeight <= 0)
            return new NormalizedRect();

        return new NormalizedRect
        {
            X = x / frameWidth,
            Y = y / frameHeight,
            W = width / frameWidth,
            H = height / frameHeight,
        };
    }

    public static OcrWordBox Word(
        string text,
        double x,
        double y,
        double width,
        double height,
        int frameWidth,
        int frameHeight) =>
        new()
        {
            Text = text,
            Box = FromPixels(x, y, width, height, frameWidth, frameHeight),
        };

    /// <summary>
    /// Word boxes from a layout crop are 0–1 of that crop. Map them back to the full frame.
    /// </summary>
    public static OcrFrameResult MapToFrame(OcrFrameResult local, NormalizedRect region)
    {
        if (local.Words.Count == 0)
            return local;

        var words = new List<OcrWordBox>(local.Words.Count);
        foreach (var word in local.Words)
        {
            words.Add(new OcrWordBox
            {
                Text = word.Text,
                Box = new NormalizedRect
                {
                    X = region.X + word.Box.X * region.W,
                    Y = region.Y + word.Box.Y * region.H,
                    W = word.Box.W * region.W,
                    H = word.Box.H * region.H,
                },
            });
        }

        return new OcrFrameResult
        {
            Text = local.Text,
            Words = words,
        };
    }

    /// <summary>Words whose box center falls inside the frame-relative rect.</summary>
    public static IReadOnlyList<OcrWordBox> WordsWithin(
        IReadOnlyList<OcrWordBox> words,
        NormalizedRect rect)
    {
        var kept = new List<OcrWordBox>();
        foreach (var word in words)
        {
            var cx = word.Box.X + word.Box.W / 2;
            var cy = word.Box.Y + word.Box.H / 2;
            if (cx >= rect.X && cx <= rect.X + rect.W && cy >= rect.Y && cy <= rect.Y + rect.H)
                kept.Add(word);
        }

        return kept;
    }
}
