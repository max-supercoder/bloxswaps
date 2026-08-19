using System.Runtime.InteropServices;
using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Input;

internal sealed class SendInputClicker : IClicker
{
    public SendInputClicker(Func<IntPtr> hwnd)
    {
        _hwnd = hwnd;
    }

    private readonly Func<IntPtr> _hwnd;

    /// <summary>
    /// Only click path: foreground the HWND, then SetCursorPos + mouse_event.
    /// PostMessage background clicks are out of scope (Roblox ignores them).
    /// Idle vision ticks must not call this.
    /// </summary>
    public void Click(NormalizedPoint point)
    {
        var hwnd = _hwnd();
        if (hwnd == IntPtr.Zero)
            throw new InvalidOperationException("No HWND to click.");

        SetForegroundWindow(hwnd);
        Thread.Sleep(40);
        GetClientRect(hwnd, out var client);
        var x = client.Left + (int)Math.Round(point.X * Math.Max(1, client.Right - client.Left));
        var y = client.Top + (int)Math.Round(point.Y * Math.Max(1, client.Bottom - client.Top));
        var pt = new POINT { X = x, Y = y };
        ClientToScreen(hwnd, ref pt);
        SetCursorPos(pt.X, pt.Y);
        mouse_event(MOUSEEVENTF_LEFTDOWN, 0, 0, 0, UIntPtr.Zero);
        Thread.Sleep(30);
        mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, UIntPtr.Zero);
        Thread.Sleep(80);
    }

    public void TypeText(string text)
    {
        const byte vkControl = 0x11;
        const byte vkA = 0x41;
        const byte vkBack = 0x08;
        keybd_event(vkControl, 0, 0, UIntPtr.Zero);
        keybd_event(vkA, 0, 0, UIntPtr.Zero);
        keybd_event(vkA, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
        keybd_event(vkControl, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
        Thread.Sleep(20);
        keybd_event(vkBack, 0, 0, UIntPtr.Zero);
        keybd_event(vkBack, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
        Thread.Sleep(30);

        foreach (var ch in text)
        {
            var scan = VkKeyScan(ch);
            var vk = (byte)(scan & 0xFF);
            var shift = (scan & 0x100) != 0;
            if (shift)
                keybd_event(0x10, 0, 0, UIntPtr.Zero);
            keybd_event(vk, 0, 0, UIntPtr.Zero);
            keybd_event(vk, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
            if (shift)
                keybd_event(0x10, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
            Thread.Sleep(20);
        }
    }

    private const uint MOUSEEVENTF_LEFTDOWN = 0x0002;
    private const uint MOUSEEVENTF_LEFTUP = 0x0004;
    private const uint KEYEVENTF_KEYUP = 0x0002;

    [DllImport("user32.dll")]
    private static extern bool SetForegroundWindow(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern bool GetClientRect(IntPtr hWnd, out RECT lpRect);

    [DllImport("user32.dll")]
    private static extern bool ClientToScreen(IntPtr hWnd, ref POINT lpPoint);

    [DllImport("user32.dll")]
    private static extern bool SetCursorPos(int X, int Y);

    [DllImport("user32.dll")]
    private static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, UIntPtr dwExtraInfo);

    [DllImport("user32.dll")]
    private static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern short VkKeyScan(char ch);

    [StructLayout(LayoutKind.Sequential)]
    private struct RECT
    {
        public int Left;
        public int Top;
        public int Right;
        public int Bottom;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct POINT
    {
        public int X;
        public int Y;
    }
}
