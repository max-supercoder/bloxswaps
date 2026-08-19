using System.Runtime.InteropServices;
using System.Text;

namespace BloxSwaps.BotAgent.Capture;

internal static class WgcHwndProbe
{
    private const int GaRoot = 2;
    private const int DwmwaCloaked = 14;
    private const int GwlExstyle = -20;
    private const int WsExLayered = 0x00080000;
    private const int WsExToolwindow = 0x00000080;
    private const int WsExNoactivate = 0x08000000;

    public static Dictionary<string, object?> Describe(IntPtr hwnd)
    {
        GetClientRect(hwnd, out var client);
        GetWindowRect(hwnd, out var wnd);
        var classBuf = new StringBuilder(256);
        GetClassName(hwnd, classBuf, classBuf.Capacity);
        var root = GetAncestor(hwnd, GaRoot);
        DwmGetWindowAttribute(hwnd, DwmwaCloaked, out var cloaked, sizeof(int));
        var ex = (long)GetWindowLongPtr(hwnd, GwlExstyle);
        return new Dictionary<string, object?>
        {
            ["hwnd"] = hwnd.ToInt64(),
            ["isWindow"] = IsWindow(hwnd),
            ["isVisible"] = IsWindowVisible(hwnd),
            ["isIconic"] = IsIconic(hwnd),
            ["isZoomed"] = IsZoomed(hwnd),
            ["clientW"] = client.Right - client.Left,
            ["clientH"] = client.Bottom - client.Top,
            ["wndL"] = wnd.Left,
            ["wndT"] = wnd.Top,
            ["wndW"] = wnd.Right - wnd.Left,
            ["wndH"] = wnd.Bottom - wnd.Top,
            ["className"] = classBuf.ToString(),
            ["isTopLevel"] = root == hwnd,
            ["rootHwnd"] = root.ToInt64(),
            ["cloaked"] = cloaked,
            ["exStyle"] = ex,
            ["exLayered"] = (ex & WsExLayered) != 0,
            ["exToolwindow"] = (ex & WsExToolwindow) != 0,
            ["exNoactivate"] = (ex & WsExNoactivate) != 0,
            ["captureSupported"] = Windows.Graphics.Capture.GraphicsCaptureSession.IsSupported(),
        };
    }

    [DllImport("user32.dll")]
    private static extern bool IsWindow(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern bool IsWindowVisible(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern bool IsIconic(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern bool IsZoomed(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern bool GetClientRect(IntPtr hWnd, out RECT lpRect);

    [DllImport("user32.dll")]
    private static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);

    [DllImport("user32.dll")]
    private static extern IntPtr GetAncestor(IntPtr hwnd, int gaFlags);

    [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")]
    private static extern nint GetWindowLongPtr(IntPtr hWnd, int nIndex);

    [DllImport("dwmapi.dll")]
    private static extern int DwmGetWindowAttribute(IntPtr hwnd, int dwAttribute, out int pvAttribute, int cbAttribute);

    [StructLayout(LayoutKind.Sequential)]
    private struct RECT
    {
        public int Left;
        public int Top;
        public int Right;
        public int Bottom;
    }
}
