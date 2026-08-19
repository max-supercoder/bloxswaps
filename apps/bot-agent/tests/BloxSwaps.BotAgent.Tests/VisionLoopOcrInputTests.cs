using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Tests;

public class VisionLoopOcrInputTests
{
    [Fact]
    public void ReadFullOcr_hands_the_engine_a_binarized_image()
    {
        var spy = new SpyOcr();
        var loop = new VisionLoop("1", new UiLayout(), [], Path.GetTempPath(), spy, new NoUserIds());
        loop.ReadFullOcr(RgbImage.Solid(64, 64, 120, 130, 140));
        Assert.True(spy.LastWasBinary, "engine must receive black/white pixels only");

        loop.ReadOcrFrame(RgbImage.Solid(64, 64, 120, 130, 140));
        Assert.True(spy.LastWasBinary);
    }

    private sealed class SpyOcr : IOcrReader
    {
        public bool LastWasBinary { get; private set; }

        public string Recognize(RgbImage image)
        {
            LastWasBinary = IsBinary(image);
            return "";
        }

        public OcrFrameResult RecognizeFrame(RgbImage image)
        {
            LastWasBinary = IsBinary(image);
            return new OcrFrameResult();
        }

        private static bool IsBinary(RgbImage image)
        {
            for (var i = 0; i < image.Bgra.Length; i += 4)
            {
                if (image.Bgra[i] is not (0 or 255))
                    return false;
            }
            return true;
        }
    }

    private sealed class NoUserIds : IUserIdResolver
    {
        public Task<string?> ResolveUserIdAsync(string username, CancellationToken cancellationToken = default) =>
            Task.FromResult<string?>(null);
    }
}
