using BloxSwaps.BotAgent.Contracts;

namespace BloxSwaps.BotAgent.Core.Vision;

public sealed class TemplateHit
{
    public required string Name { get; init; }

    public required NormalizedRect Box { get; init; }

    public required double Score { get; init; }

    public NormalizedPoint Centroid => new()
    {
        X = Box.X + Box.W * 0.5,
        Y = Box.Y + Box.H * 0.5,
    };
}

/// <summary>
/// Grayscale normalized cross-correlation. Search is ROI + half-res coarse, then full-res refine.
/// </summary>
public static class TemplateMatcher
{
    public const double MinScore = 0.70;

    public static readonly NormalizedRect TradeRequestRight = new()
    {
        X = 0.75,
        Y = 0.10,
        W = 0.25,
        H = 0.50,
    };

    public static readonly NormalizedRect LobbyModePanel = new()
    {
        X = 0.28,
        Y = 0.40,
        W = 0.35,
        H = 0.30,
    };

    public static readonly NormalizedRect ServerHud = new()
    {
        X = 0.00,
        Y = 0.88,
        W = 0.18,
        H = 0.12,
    };

    public static TemplateHit? Find(
        RgbImage frame,
        RgbImage? template,
        string name,
        NormalizedRect search,
        double minScore = MinScore)
    {
        if (template is null || template.Width < 4 || template.Height < 4)
            return null;
        if (frame.Width < template.Width || frame.Height < template.Height)
            return null;

        var halfFrame = HalfLuma(frame);
        var halfTmpl = HalfLuma(template);
        var coarse = BestNcc(
            halfFrame.Luma,
            halfFrame.Width,
            halfFrame.Height,
            halfTmpl.Luma,
            halfTmpl.Width,
            halfTmpl.Height,
            PixelRange(search, halfFrame.Width, halfFrame.Height, halfTmpl.Width, halfTmpl.Height),
            step: 1);
        if (coarse is null)
            return null;

        var approxX = coarse.Value.X * 2;
        var approxY = coarse.Value.Y * 2;
        var full = Luma(frame);
        var tmpl = Luma(template);
        var refinePad = 6;
        var rx0 = Math.Clamp(approxX - refinePad, 0, frame.Width - template.Width);
        var ry0 = Math.Clamp(approxY - refinePad, 0, frame.Height - template.Height);
        var rx1 = Math.Clamp(approxX + refinePad, rx0, frame.Width - template.Width);
        var ry1 = Math.Clamp(approxY + refinePad, ry0, frame.Height - template.Height);
        var fine = BestNcc(
            full.Luma,
            full.Width,
            full.Height,
            tmpl.Luma,
            template.Width,
            template.Height,
            (rx0, ry0, rx1, ry1),
            step: 1);
        if (fine is null || fine.Value.Score < minScore)
            return null;

        return new TemplateHit
        {
            Name = name,
            Score = fine.Value.Score,
            Box = new NormalizedRect
            {
                X = fine.Value.X / (double)frame.Width,
                Y = fine.Value.Y / (double)frame.Height,
                W = template.Width / (double)frame.Width,
                H = template.Height / (double)frame.Height,
            },
        };
    }

    private static (int X, int Y, double Score)? BestNcc(
        int[] hay,
        int hw,
        int hh,
        int[] needle,
        int nw,
        int nh,
        (int X0, int Y0, int X1, int Y1) range,
        int step)
    {
        if (nw < 2 || nh < 2 || hw < nw || hh < nh)
            return null;

        var n = nw * nh;
        long sumT = 0;
        for (var i = 0; i < needle.Length; i++)
            sumT += needle[i];
        var meanT = sumT / (double)n;
        var tZero = new double[n];
        double sumT2 = 0;
        for (var i = 0; i < n; i++)
        {
            var z = needle[i] - meanT;
            tZero[i] = z;
            sumT2 += z * z;
        }

        if (sumT2 < 1e-6)
            return null;

        var x0 = Math.Clamp(range.X0, 0, hw - nw);
        var y0 = Math.Clamp(range.Y0, 0, hh - nh);
        var x1 = Math.Clamp(range.X1, x0, hw - nw);
        var y1 = Math.Clamp(range.Y1, y0, hh - nh);
        step = Math.Max(1, step);

        var bestX = x0;
        var bestY = y0;
        var best = double.NegativeInfinity;
        for (var y = y0; y <= y1; y += step)
        {
            for (var x = x0; x <= x1; x += step)
            {
                double cross = 0;
                double sumP = 0;
                double sumP2 = 0;
                var ti = 0;
                for (var ty = 0; ty < nh; ty++)
                {
                    var row = (y + ty) * hw + x;
                    for (var tx = 0; tx < nw; tx++)
                    {
                        var p = hay[row + tx];
                        cross += tZero[ti++] * p;
                        sumP += p;
                        sumP2 += p * p;
                    }
                }

                var meanP = sumP / n;
                var varP = sumP2 - n * meanP * meanP;
                if (varP < 1e-6)
                    continue;
                var score = cross / Math.Sqrt(sumT2 * varP);
                if (score > best)
                {
                    best = score;
                    bestX = x;
                    bestY = y;
                }
            }
        }

        return best == double.NegativeInfinity ? null : (bestX, bestY, best);
    }

    private static (int X0, int Y0, int X1, int Y1) PixelRange(
        NormalizedRect search,
        int frameW,
        int frameH,
        int tmplW,
        int tmplH)
    {
        var x0 = (int)Math.Floor(search.X * frameW);
        var y0 = (int)Math.Floor(search.Y * frameH);
        var x1 = (int)Math.Ceiling((search.X + search.W) * frameW) - tmplW;
        var y1 = (int)Math.Ceiling((search.Y + search.H) * frameH) - tmplH;
        return (x0, y0, x1, y1);
    }

    private static (int[] Luma, int Width, int Height) Luma(RgbImage image)
    {
        var n = image.Width * image.Height;
        var data = new int[n];
        var bgra = image.Bgra;
        for (var i = 0; i < n; i++)
        {
            var o = i * 4;
            data[i] = (bgra[o + 2] * 3 + bgra[o + 1] * 6 + bgra[o]) / 10;
        }

        return (data, image.Width, image.Height);
    }

    private static (int[] Luma, int Width, int Height) HalfLuma(RgbImage image)
    {
        var w = Math.Max(1, image.Width / 2);
        var h = Math.Max(1, image.Height / 2);
        var data = new int[w * h];
        var bgra = image.Bgra;
        var srcW = image.Width;
        for (var y = 0; y < h; y++)
        {
            var srcY = Math.Min(y * 2, image.Height - 1);
            for (var x = 0; x < w; x++)
            {
                var srcX = Math.Min(x * 2, srcW - 1);
                var o = (srcY * srcW + srcX) * 4;
                data[y * w + x] = (bgra[o + 2] * 3 + bgra[o + 1] * 6 + bgra[o]) / 10;
            }
        }

        return (data, w, h);
    }
}
