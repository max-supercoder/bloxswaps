using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core;
using BloxSwaps.BotAgent.Core.Vision;
using Windows.Graphics.Imaging;
using Windows.Media.Ocr;
using Windows.Storage;

namespace BloxSwaps.BotAgent.Ocr;

internal sealed class WindowsOcrEngine : IOcrReader
{
    private readonly OcrEngine? _engine = OcrEngine.TryCreateFromUserProfileLanguages();
    private bool _loggedFailure;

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
        return RecognizeAsync(OcrPreprocess.ForOcr(image)).GetAwaiter().GetResult();
    }

    private async Task<OcrFrameResult> RecognizeAsync(RgbImage image)
    {
        var path = Path.Combine(Path.GetTempPath(), "bloxswaps-ocr-" + Guid.NewGuid().ToString("N") + ".png");
        try
        {
            image.SavePng(path);
            var file = await StorageFile.GetFileFromPathAsync(path);
            using var stream = await file.OpenAsync(Windows.Storage.FileAccessMode.Read);
            var decoder = await BitmapDecoder.CreateAsync(stream);
            using var bitmap = await decoder.GetSoftwareBitmapAsync();
            var result = await _engine!.RecognizeAsync(bitmap);
            return ToFrame(result, image.Width, image.Height);
        }
        catch (Exception ex)
        {
            LogOnce(ex.Message);
            return new OcrFrameResult();
        }
        finally
        {
            try { File.Delete(path); } catch { /* ignore */ }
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

    private void LogOnce(string message)
    {
        if (_loggedFailure)
            return;
        _loggedFailure = true;
        Console.WriteLine("[ocr] " + message);
    }
}
