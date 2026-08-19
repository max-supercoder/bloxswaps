using System.Runtime.InteropServices.WindowsRuntime;
using BloxSwaps.BotAgent.Core;
using BloxSwaps.BotAgent.Core.Vision;
using Windows.Graphics.Imaging;
using Windows.Media.Ocr;

namespace BloxSwaps.BotAgent.Ocr;

/// <summary>
/// Windows.Media.Ocr adapter. Callers own preprocessing (LayoutOcr / VisionLoop binarize the
/// crop first); this class only converts the BGRA buffer to a SoftwareBitmap in memory —
/// no temp PNG, no disk I/O on the vision tick.
/// </summary>
internal sealed class WindowsOcrEngine : IOcrReader
{
    private readonly OcrEngine? _engine = OcrEngine.TryCreateFromUserProfileLanguages();
    private readonly HashSet<string> _loggedFailures = [];

    public string Recognize(RgbImage image) => RecognizeFrame(image).Text;

    public OcrFrameResult RecognizeFrame(RgbImage image)
    {
        if (_engine is null)
        {
            LogOnce("engine unavailable (TryCreateFromUserProfileLanguages returned null)");
            return new OcrFrameResult();
        }

        if (image.Width < 8 || image.Height < 8)
            return new OcrFrameResult();
        return RecognizeAsync(image).GetAwaiter().GetResult();
    }

    private async Task<OcrFrameResult> RecognizeAsync(RgbImage image)
    {
        try
        {
            using var bitmap = SoftwareBitmap.CreateCopyFromBuffer(
                image.Bgra.AsBuffer(),
                BitmapPixelFormat.Bgra8,
                image.Width,
                image.Height,
                BitmapAlphaMode.Premultiplied);
            var result = await _engine!.RecognizeAsync(bitmap);
            return ToFrame(result, image.Width, image.Height);
        }
        catch (Exception ex)
        {
            LogOnce(ex.GetType().Name + ": " + ex.Message);
            return new OcrFrameResult();
        }
    }

    private static OcrFrameResult ToFrame(Windows.Media.Ocr.OcrResult result, int width, int height)
    {
        var words = new List<OcrWordBox>();
        if (result.Lines is not null && width > 0 && height > 0)
        {
            foreach (var line in result.Lines)
            {
                if (line.Words is null)
                    continue;
                foreach (var word in line.Words)
                {
                    var r = word.BoundingRect;
                    words.Add(new OcrWordBox
                    {
                        Text = word.Text ?? "",
                        Box = OcrGeometry.FromPixels(r.X, r.Y, r.Width, r.Height, width, height),
                    });
                }
            }
        }

        return new OcrFrameResult
        {
            Text = result.Text ?? "",
            Words = words,
        };
    }

    /// <summary>Each distinct failure message logs once (capped) — not "first error ever wins".</summary>
    private void LogOnce(string message)
    {
        lock (_loggedFailures)
        {
            if (_loggedFailures.Count >= 8 || !_loggedFailures.Add(message))
                return;
        }

        Console.WriteLine("[ocr] " + message);
    }
}
