using SixLabors.ImageSharp;
using SixLabors.ImageSharp.PixelFormats;
using SixLabors.ImageSharp.Processing;

namespace BloxSwaps.BotAgent.Core.Vision;

/// <summary>
/// Tight BGRA buffer used by capture, hashing, OCR adapters, and fixture PNG I/O.
/// </summary>
public sealed class RgbImage
{
    public RgbImage(int width, int height, byte[] bgra)
    {
        if (width <= 0 || height <= 0)
            throw new ArgumentOutOfRangeException(nameof(width));
        if (bgra.Length < width * height * 4)
            throw new ArgumentException("Buffer is smaller than width*height*4.", nameof(bgra));

        Width = width;
        Height = height;
        Bgra = bgra;
    }

    public int Width { get; }

    public int Height { get; }

    public byte[] Bgra { get; }

    public bool IsPlaceholder => Width < 32 || Height < 32;

    public static RgbImage Solid(int width, int height, byte r, byte g, byte b)
    {
        var data = new byte[width * height * 4];
        for (var i = 0; i < data.Length; i += 4)
        {
            data[i] = b;
            data[i + 1] = g;
            data[i + 2] = r;
            data[i + 3] = 255;
        }

        return new RgbImage(width, height, data);
    }

    public void FillRect(int x, int y, int w, int h, byte r, byte g, byte b)
    {
        var x1 = Math.Clamp(x, 0, Width);
        var y1 = Math.Clamp(y, 0, Height);
        var x2 = Math.Clamp(x + w, 0, Width);
        var y2 = Math.Clamp(y + h, 0, Height);
        for (var py = y1; py < y2; py++)
        {
            var row = py * Width * 4;
            for (var px = x1; px < x2; px++)
            {
                var i = row + px * 4;
                Bgra[i] = b;
                Bgra[i + 1] = g;
                Bgra[i + 2] = r;
                Bgra[i + 3] = 255;
            }
        }
    }

    public void StrokeRect(int x, int y, int w, int h, byte r, byte g, byte b, int thickness = 1)
    {
        if (w <= 0 || h <= 0 || thickness <= 0)
            return;
        FillRect(x, y, w, thickness, r, g, b);
        FillRect(x, y + h - thickness, w, thickness, r, g, b);
        FillRect(x, y, thickness, h, r, g, b);
        FillRect(x + w - thickness, y, thickness, h, r, g, b);
    }

    public void SetPixel(int x, int y, byte r, byte g, byte b)
    {
        if ((uint)x >= (uint)Width || (uint)y >= (uint)Height)
            return;
        var i = (y * Width + x) * 4;
        Bgra[i] = b;
        Bgra[i + 1] = g;
        Bgra[i + 2] = r;
        Bgra[i + 3] = 255;
    }

    public void Blit(RgbImage src, int destX, int destY)
    {
        var x1 = Math.Clamp(destX, 0, Width);
        var y1 = Math.Clamp(destY, 0, Height);
        var copyW = Math.Min(src.Width, Width - x1);
        var copyH = Math.Min(src.Height, Height - y1);
        var srcX = x1 - destX;
        var srcY = y1 - destY;
        if (copyW <= 0 || copyH <= 0)
            return;
        for (var row = 0; row < copyH; row++)
        {
            var srcOff = ((srcY + row) * src.Width + srcX) * 4;
            var dstOff = ((y1 + row) * Width + x1) * 4;
            Buffer.BlockCopy(src.Bgra, srcOff, Bgra, dstOff, copyW * 4);
        }
    }

    public RgbImage Crop(int x, int y, int w, int h)
    {
        var x1 = Math.Clamp(x, 0, Width - 1);
        var y1 = Math.Clamp(y, 0, Height - 1);
        var cw = Math.Clamp(w, 1, Width - x1);
        var ch = Math.Clamp(h, 1, Height - y1);
        var dest = new byte[cw * ch * 4];
        for (var row = 0; row < ch; row++)
        {
            var src = ((y1 + row) * Width + x1) * 4;
            Buffer.BlockCopy(Bgra, src, dest, row * cw * 4, cw * 4);
        }

        return new RgbImage(cw, ch, dest);
    }

    public (byte R, byte G, byte B) AverageColor()
    {
        long r = 0, g = 0, b = 0;
        var pixels = Width * Height;
        for (var i = 0; i < pixels; i++)
        {
            var o = i * 4;
            b += Bgra[o];
            g += Bgra[o + 1];
            r += Bgra[o + 2];
        }

        return ((byte)(r / pixels), (byte)(g / pixels), (byte)(b / pixels));
    }

    public void SavePng(string path)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(path) ?? ".");
        using var image = Image.LoadPixelData<Bgra32>(Bgra, Width, Height);
        image.SaveAsPng(path);
    }

    public static RgbImage LoadPng(string path)
    {
        using var image = Image.Load<Bgra32>(path);
        var data = new byte[image.Width * image.Height * 4];
        image.CopyPixelDataTo(data);
        return new RgbImage(image.Width, image.Height, data);
    }

    public RgbImage Resize(int width, int height)
    {
        using var image = Image.LoadPixelData<Bgra32>(Bgra, Width, Height);
        image.Mutate(ctx => ctx.Resize(width, height));
        var data = new byte[width * height * 4];
        image.CopyPixelDataTo(data);
        return new RgbImage(width, height, data);
    }

    public RgbImage Clone()
    {
        var copy = new byte[Bgra.Length];
        Buffer.BlockCopy(Bgra, 0, copy, 0, Bgra.Length);
        return new RgbImage(Width, Height, copy);
    }
}
