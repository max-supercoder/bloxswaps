using System.Runtime.InteropServices;
using BloxSwaps.BotAgent.Core;

namespace BloxSwaps.BotAgent.Sandbox;

/// <summary>
/// Force the Player client area to the mandated 1280×720 before the vision loop.
/// </summary>
internal static class PlayerWindow
{
    private const int SwRestore = 9;
    private const int GwlStyle = -16;
    private const int GwlExstyle = -20;

    public static void ResizeClientOrHalt(IntPtr hwnd, int clientWidth, int clientHeight)
    {
        if (hwnd == IntPtr.Zero)
            throw new InvalidOperationException($"Failed to resize Roblox Player client to {clientWidth}x{clientHeight}: no HWND.");
        if (clientWidth <= 0 || clientHeight <= 0 || !PlayerClientSize.IsSixteenByNine(clientWidth, clientHeight))
            throw PlayerClientSize.Halt(clientWidth, clientHeight);

        ShowWindow(hwnd, SwRestore);
        if (!GetWindowRect(hwnd, out var wnd))
            throw new InvalidOperationException($"Failed to resize Roblox Player client to {clientWidth}x{clientHeight}.");

        var style = (uint)GetWindowLongPtr(hwnd, GwlStyle);
        var ex = (uint)GetWindowLongPtr(hwnd, GwlExstyle);
        var desired = new RECT { Left = 0, Top = 0, Right = clientWidth, Bottom = clientHeight };
        var dpi = GetDpiForWindow(hwnd);
        if (dpi == 0 || !AdjustWindowRectExForDpi(ref desired, style, false, ex, dpi))
        {
            desired = new RECT { Left = 0, Top = 0, Right = clientWidth, Bottom = clientHeight };
            if (!AdjustWindowRectEx(ref desired, style, false, ex))
                throw new InvalidOperationException($"Failed to resize Roblox Player client to {clientWidth}x{clientHeight}.");
        }

        var outerW = desired.Right - desired.Left;
        var outerH = desired.Bottom - desired.Top;
        if (!MoveWindow(hwnd, wnd.Left, wnd.Top, outerW, outerH, true))
            throw new InvalidOperationException($"Failed to resize Roblox Player client to {clientWidth}x{clientHeight}.");

        if (!GetClientRect(hwnd, out var client))
            throw new InvalidOperationException($"Failed to resize Roblox Player client to {clientWidth}x{clientHeight}.");
        var gotW = client.Right - client.Left;
        var gotH = client.Bottom - client.Top;
        if (Math.Abs(gotW - clientWidth) > 2 || Math.Abs(gotH - clientHeight) > 2)
            throw PlayerClientSize.Halt(gotW, gotH);

        Console.WriteLine($"[hwnd] client {gotW}x{gotH}");
    }

    [DllImport("user32.dll")]
    private static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

    [DllImport("user32.dll")]
    private static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);

    [DllImport("user32.dll")]
    private static extern bool GetClientRect(IntPtr hWnd, out RECT lpRect);

    [DllImport("user32.dll")]
    private static extern bool MoveWindow(IntPtr hWnd, int x, int y, int nWidth, int nHeight, bool bRepaint);

    [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")]
    private static extern nint GetWindowLongPtr(IntPtr hWnd, int nIndex);

    [DllImport("user32.dll")]
    private static extern uint GetDpiForWindow(IntPtr hwnd);

    [DllImport("user32.dll")]
    private static extern bool AdjustWindowRectExForDpi(
        ref RECT lpRect,
        uint dwStyle,
        bool bMenu,
        uint dwExStyle,
        uint dpi);

    [DllImport("user32.dll")]
    private static extern bool AdjustWindowRectEx(ref RECT lpRect, uint dwStyle, bool bMenu, uint dwExStyle);

    [StructLayout(LayoutKind.Sequential)]
    private struct RECT
    {
        public int Left;
        public int Top;
        public int Right;
        public int Bottom;
    }
}
