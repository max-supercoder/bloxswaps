using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Core;

/// <summary>
/// WGC CreateForWindow includes title bar / borders. Clicks use GetClientRect.
/// Crop the capture so 0–1 points match SendInputClicker client space.
/// Lab: 1282×752 capture vs 1280×720 client (32px chrome, ~20px Accept miss down).
/// </summary>
public static class ClientFrame
{
    public static (int X, int Y) ChromeOrigin(int frameWidth, int frameHeight, int clientWidth, int clientHeight)
    {
        var extraW = Math.Max(0, frameWidth - clientWidth);
        var extraH = Math.Max(0, frameHeight - clientHeight);
        var x = extraW / 2;
        var y = extraH - extraW / 2;
        if (y < 0)
            y = 0;
        if (x + clientWidth > frameWidth)
            x = Math.Max(0, frameWidth - clientWidth);
        if (y + clientHeight > frameHeight)
            y = Math.Max(0, frameHeight - clientHeight);
        return (x, y);
    }

    public static RgbImage Align(RgbImage frame, int clientWidth, int clientHeight)
    {
        if (clientWidth <= 0 || clientHeight <= 0)
            return frame;
        if (frame.Width == clientWidth && frame.Height == clientHeight)
            return frame;
        if (PlayerClientSize.Matches(frame.Width, frame.Height)
            && Math.Abs(clientWidth - PlayerClientSize.Width) <= 2
            && Math.Abs(clientHeight - PlayerClientSize.Height) <= 2)
            return frame;
        if (frame.Width < clientWidth || frame.Height < clientHeight)
            return frame;

        var (x, y) = ChromeOrigin(frame.Width, frame.Height, clientWidth, clientHeight);
        return frame.Crop(x, y, clientWidth, clientHeight);
    }
}
