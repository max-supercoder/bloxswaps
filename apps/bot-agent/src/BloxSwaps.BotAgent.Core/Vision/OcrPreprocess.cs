namespace BloxSwaps.BotAgent.Core.Vision;

/// <summary>
/// Prepare a layout crop for Windows OCR: grayscale, then a strict binary threshold.
/// Black text on white. Roblox drop shadows / anti-aliasing collapse to ink.
/// </summary>
public static class OcrPreprocess
{
    /// <summary>Luma below this becomes black (text); at or above becomes white.</summary>
    public const byte Threshold = 160;

    public static RgbImage ForOcr(RgbImage source)
    {
        var pixels = source.Width * source.Height;
        var dest = new byte[pixels * 4];
        for (var i = 0; i < pixels; i++)
        {
            var o = i * 4;
            var b = source.Bgra[o];
            var g = source.Bgra[o + 1];
            var r = source.Bgra[o + 2];
            var luma = (r * 3 + g * 6 + b) / 10;
            var v = luma < Threshold ? (byte)0 : (byte)255;
            dest[o] = v;
            dest[o + 1] = v;
            dest[o + 2] = v;
            dest[o + 3] = 255;
        }

        return new RgbImage(source.Width, source.Height, dest);
    }

    public static RgbImage ForLightText(RgbImage source)
    {
        var prepared = ForOcr(source);
        var dest = prepared.Bgra;
        for (var i = 0; i < dest.Length; i += 4)
        {
            dest[i] = (byte)(255 - dest[i]);
            dest[i + 1] = (byte)(255 - dest[i + 1]);
            dest[i + 2] = (byte)(255 - dest[i + 2]);
        }

        return prepared;
    }
}
