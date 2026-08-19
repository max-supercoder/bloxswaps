namespace BloxSwaps.BotAgent.Core.Vision;

/// <summary>
/// 64-bit difference hash. Hamming distance ≤ <see cref="AgreeDistance"/> counts as the same icon.
/// </summary>
public static class PerceptualHash
{
    public const int AgreeDistance = 10;

    public static ulong Compute(RgbImage image)
    {
        var small = image.Resize(9, 8);
        ulong hash = 0;
        var bit = 0;
        for (var y = 0; y < 8; y++)
        {
            for (var x = 0; x < 8; x++)
            {
                var left = Luma(small, x, y);
                var right = Luma(small, x + 1, y);
                if (left > right)
                    hash |= 1UL << bit;
                bit++;
            }
        }

        return hash;
    }

    public static int Hamming(ulong a, ulong b)
    {
        var x = a ^ b;
        var count = 0;
        while (x != 0)
        {
            x &= x - 1;
            count++;
        }

        return count;
    }

    private static int Luma(RgbImage image, int x, int y)
    {
        var i = (y * image.Width + x) * 4;
        var b = image.Bgra[i];
        var g = image.Bgra[i + 1];
        var r = image.Bgra[i + 2];
        return (r * 3 + g * 6 + b) / 10;
    }
}
