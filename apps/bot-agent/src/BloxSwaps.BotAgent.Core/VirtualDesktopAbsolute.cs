namespace BloxSwaps.BotAgent.Core;

/// <summary>
/// Screen pixels → SendInput absolute coords (0–65535 of the virtual desktop).
/// Win32: dx = (screenX - SM_XVIRTUALSCREEN) * 65535 / (SM_CXVIRTUALSCREEN - 1).
/// </summary>
public static class VirtualDesktopAbsolute
{
    public const int Max = 65535;

    public static (int Dx, int Dy) FromScreen(
        int screenX,
        int screenY,
        int virtualOriginX,
        int virtualOriginY,
        int virtualWidth,
        int virtualHeight) =>
        (Axis(screenX, virtualOriginX, virtualWidth), Axis(screenY, virtualOriginY, virtualHeight));

    public static int Axis(int screen, int origin, int size)
    {
        if (size <= 1)
            return 0;
        var value = (int)(((long)screen - origin) * Max / (size - 1));
        if (value < 0)
            return 0;
        if (value > Max)
            return Max;
        return value;
    }
}
