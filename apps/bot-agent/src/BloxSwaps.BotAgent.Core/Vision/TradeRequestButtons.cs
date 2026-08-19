using BloxSwaps.BotAgent.Contracts;

namespace BloxSwaps.BotAgent.Core.Vision;

/// <summary>
/// Tight right-strip clustering for the inbound request sidebar. The packed player list
/// moves Accept/Decline vertically; a single layout Y cannot cover 2-player vs full-server.
/// </summary>
public static class TradeRequestButtons
{
    public const double RightStripX = 0.80;

    public static bool TryLocate(RgbImage frame, out NormalizedPoint accept, out NormalizedPoint decline)
    {
        accept = new NormalizedPoint();
        decline = new NormalizedPoint();
        if (frame.Width < 200 || frame.Height < 200)
            return false;

        var x0 = Math.Clamp((int)(frame.Width * RightStripX), 0, frame.Width - 1);
        var greens = Cluster(frame, x0, IsGreen);
        var reds = Cluster(frame, x0, IsRed);

        ClusterInfo? bestGreen = null;
        ClusterInfo? bestRed = null;
        var bestN = 0;
        foreach (var green in greens)
        {
            if (!IsButtonShape(green, frame))
                continue;
            foreach (var red in reds)
            {
                if (!IsButtonShape(red, frame))
                    continue;
                if (green.Cx >= red.Cx)
                    continue;
                if (Math.Abs(green.Cy - red.Cy) / frame.Height > 0.025)
                    continue;
                if (green.N <= bestN)
                    continue;
                bestN = green.N;
                bestGreen = green;
                bestRed = red;
            }
        }

        if (bestGreen is null || bestRed is null)
            return false;

        accept = new NormalizedPoint { X = bestGreen.Cx / frame.Width, Y = bestGreen.Cy / frame.Height };
        decline = new NormalizedPoint { X = bestRed.Cx / frame.Width, Y = bestRed.Cy / frame.Height };
        return true;
    }

    private static bool IsGreen(byte r, byte g, byte b) =>
        g >= 90 && g > r + 25 && g > b + 25 && r < 180;

    private static bool IsRed(byte r, byte g, byte b) =>
        r >= 110 && r > g + 30 && r > b + 20 && g < 120;

    private static bool IsButtonShape(ClusterInfo cluster, RgbImage frame)
    {
        var nw = (cluster.MaxX - cluster.MinX + 1) / (double)frame.Width;
        var nh = (cluster.MaxY - cluster.MinY + 1) / (double)frame.Height;
        if (nw is < 0.04 or > 0.14 || nh is < 0.018 or > 0.06)
            return false;
        var aspect = (cluster.MaxX - cluster.MinX + 1) / (double)Math.Max(1, cluster.MaxY - cluster.MinY + 1);
        return aspect is >= 2 and <= 8;
    }

    private static List<ClusterInfo> Cluster(RgbImage frame, int x0, Func<byte, byte, byte, bool> pred)
    {
        var width = frame.Width;
        var height = frame.Height;
        var stripW = width - x0;
        var seen = new bool[stripW * height];
        var found = new List<ClusterInfo>();
        var minPx = Math.Max(80, (int)(width * height * 0.00015));

        for (var y = 0; y < height; y++)
        {
            for (var x = x0; x < width; x++)
            {
                var si = y * stripW + (x - x0);
                if (seen[si])
                    continue;
                var (r, g, b) = Pixel(frame, x, y);
                if (!pred(r, g, b))
                    continue;

                var n = 0;
                long sx = 0, sy = 0;
                var minX = x;
                var maxX = x;
                var minY = y;
                var maxY = y;
                var queue = new Queue<(int X, int Y)>();
                queue.Enqueue((x, y));
                seen[si] = true;
                while (queue.Count > 0)
                {
                    var (cx, cy) = queue.Dequeue();
                    n++;
                    sx += cx;
                    sy += cy;
                    if (cx < minX) minX = cx;
                    if (cx > maxX) maxX = cx;
                    if (cy < minY) minY = cy;
                    if (cy > maxY) maxY = cy;
                    TryEnqueue(cx - 1, cy);
                    TryEnqueue(cx + 1, cy);
                    TryEnqueue(cx, cy - 1);
                    TryEnqueue(cx, cy + 1);
                }

                if (n >= minPx)
                    found.Add(new ClusterInfo(n, sx / (double)n, sy / (double)n, minX, minY, maxX, maxY));

                void TryEnqueue(int nx, int ny)
                {
                    if (nx < x0 || ny < 0 || nx >= width || ny >= height)
                        return;
                    var ni = ny * stripW + (nx - x0);
                    if (seen[ni])
                        return;
                    var (rr, gg, bb) = Pixel(frame, nx, ny);
                    if (!pred(rr, gg, bb))
                        return;
                    seen[ni] = true;
                    queue.Enqueue((nx, ny));
                }
            }
        }

        return found;
    }

    private static (byte R, byte G, byte B) Pixel(RgbImage frame, int x, int y)
    {
        var i = (y * frame.Width + x) * 4;
        return (frame.Bgra[i + 2], frame.Bgra[i + 1], frame.Bgra[i]);
    }

    private sealed class ClusterInfo(int n, double cx, double cy, int minX, int minY, int maxX, int maxY)
    {
        public int N { get; } = n;
        public double Cx { get; } = cx;
        public double Cy { get; } = cy;
        public int MinX { get; } = minX;
        public int MinY { get; } = minY;
        public int MaxX { get; } = maxX;
        public int MaxY { get; } = maxY;
    }
}
