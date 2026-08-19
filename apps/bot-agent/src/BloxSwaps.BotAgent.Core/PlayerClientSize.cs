namespace BloxSwaps.BotAgent.Core;

/// <summary>
/// Mandated Roblox Player client size (16:9). Layout 0–1 values are calibrated to this.
/// Other aspect ratios are unsupported.
/// </summary>
public static class PlayerClientSize
{
    public const int Width = 1280;

    public const int Height = 720;

    public static bool Matches(int width, int height) =>
        Math.Abs(width - Width) <= 2 && Math.Abs(height - Height) <= 2;

    public static bool IsSixteenByNine(int width, int height) =>
        height > 0 && Math.Abs(width / (double)height - 16.0 / 9.0) < 0.02;

    /// <summary>
    /// Outer window size that yields a 1280×720 client given current chrome
    /// (window rect minus client rect).
    /// </summary>
    public static (int Width, int Height) OuterSize(
        int windowWidth,
        int windowHeight,
        int clientWidth,
        int clientHeight)
    {
        if (clientWidth <= 0 || clientHeight <= 0)
            throw Halt(clientWidth, clientHeight);
        return (Width + (windowWidth - clientWidth), Height + (windowHeight - clientHeight));
    }

    public static InvalidOperationException Halt(int actualWidth, int actualHeight) =>
        new(
            $"Failed to resize Roblox Player client to {Width}x{Height} (got {actualWidth}x{actualHeight}). Different aspect ratios are unsupported.");
}
