using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core;

namespace BloxSwaps.BotAgent.Core.Vision;

/// <summary>
/// Crop to a layout rect, threshold, OCR that bitmap, then map word boxes back to 0–1 of the frame.
/// Do not OCR the whole client for username / labels when a crop exists.
/// </summary>
public static class LayoutOcr
{
    public static OcrFrameResult Read(IOcrReader ocr, RgbImage frame, NormalizedRect region, bool lightText = false)
    {
        var crop = SlotMatcher.CropNormalized(frame, region);
        var prepared = lightText ? OcrPreprocess.ForLightText(crop) : OcrPreprocess.ForOcr(crop);
        var local = ocr.RecognizeFrame(prepared);
        return OcrGeometry.MapToFrame(local, region);
    }

    public static OcrFrameResult ReadMany(IOcrReader ocr, RgbImage frame, IEnumerable<NormalizedRect> regions)
    {
        var texts = new List<string>();
        var words = new List<OcrWordBox>();
        foreach (var region in regions)
        {
            if (region.W <= 0 || region.H <= 0)
                continue;
            var part = Read(ocr, frame, region);
            if (!string.IsNullOrWhiteSpace(part.Text))
                texts.Add(part.Text);
            words.AddRange(part.Words);
        }

        return new OcrFrameResult
        {
            Text = string.Join('\n', texts),
            Words = words,
        };
    }
}
