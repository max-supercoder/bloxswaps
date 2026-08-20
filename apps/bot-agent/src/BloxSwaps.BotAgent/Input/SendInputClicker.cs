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
    /// Only click path: foreground the HWND, SendInput MOVE|ABSOLUTE|VIRTUALDESK, then LEFTDOWN/UP.
    /// PostMessage background clicks are out of scope (Roblox ignores them).
    /// Idle vision ticks must not call this.
    /// </summary>
    public void Click(NormalizedPoint point)
    {
        var hwnd = _hwnd();
        if (hwnd == IntPtr.Zero)
            throw new InvalidOperationException("No HWND to click.");

        EnsureForeground(hwnd);

        GetClientRect(hwnd, out var client);
        var x = client.Left + (int)Math.Round(point.X * Math.Max(1, client.Right - client.Left));
        var y = client.Top + (int)Math.Round(point.Y * Math.Max(1, client.Bottom - client.Top));
        var pt = new POINT { X = x, Y = y };
        ClientToScreen(hwnd, ref pt);

        var abs = VirtualDesktopAbsolute.FromScreen(
            pt.X,
            pt.Y,
            GetSystemMetrics(SM_XVIRTUALSCREEN),
            GetSystemMetrics(SM_YVIRTUALSCREEN),
            GetSystemMetrics(SM_CXVIRTUALSCREEN),
            GetSystemMetrics(SM_CYVIRTUALSCREEN));

        SendMouse(abs.Dx, abs.Dy, MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE | MOUSEEVENTF_VIRTUALDESK);
        Thread.Sleep(60);
        SendMouse(0, 0, MOUSEEVENTF_LEFTDOWN);
        Thread.Sleep(30);
        SendMouse(0, 0, MOUSEEVENTF_LEFTUP);
        Thread.Sleep(50);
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

    private static void EnsureForeground(IntPtr hwnd)
    {
        if (TrySetForeground(hwnd))
            return;
        Console.WriteLine("[click] foreground retry");
        if (TrySetForeground(hwnd))
            return;
        Console.WriteLine("[click] foreground unverified hwnd=" + GetForegroundWindow());
    }

    private static bool TrySetForeground(IntPtr hwnd)
    {
        if (GetForegroundWindow() == hwnd)
            return true;

        var fg = GetForegroundWindow();
        var self = GetCurrentThreadId();
        var fgThread = fg != IntPtr.Zero ? GetWindowThreadProcessId(fg, out _) : 0u;
        var targetThread = GetWindowThreadProcessId(hwnd, out _);

        var attachedFg = false;
        var attachedTarget = false;
        try
        {
            if (fgThread != 0 && fgThread != self)
            {
                attachedFg = AttachThreadInput(self, fgThread, true);
                if (!attachedFg)
                    Console.WriteLine("[click] attach failed lastError=" + Marshal.GetLastWin32Error());
            }

            if (targetThread != 0 && targetThread != self && targetThread != fgThread)
            {
                attachedTarget = AttachThreadInput(self, targetThread, true);
                if (!attachedTarget)
                    Console.WriteLine("[click] attach failed lastError=" + Marshal.GetLastWin32Error());
            }

            if (IsIconic(hwnd))
                ShowWindow(hwnd, SW_RESTORE);

            BringWindowToTop(hwnd);
            SetForegroundWindow(hwnd);
            Thread.Sleep(40);
            return GetForegroundWindow() == hwnd;
        }
        finally
        {
            if (attachedTarget)
                AttachThreadInput(self, targetThread, false);
            if (attachedFg)
                AttachThreadInput(self, fgThread, false);
        }
    }

    private static void SendMouse(int dx, int dy, uint flags)
    {
        var input = new INPUT
        {
            type = INPUT_MOUSE,
            mi = new MOUSEINPUT
            {
                dx = dx,
                dy = dy,
                mouseData = 0,
                dwFlags = flags,
                time = 0,
                dwExtraInfo = UIntPtr.Zero,
            },
        };
        var sent = SendInput(1, [input], Marshal.SizeOf<INPUT>());
        if (sent == 0)
            throw new InvalidOperationException("SendInput failed: " + Marshal.GetLastWin32Error());
    }

    private const uint INPUT_MOUSE = 0;
    private const uint MOUSEEVENTF_MOVE = 0x0001;
    private const uint MOUSEEVENTF_LEFTDOWN = 0x0002;
    private const uint MOUSEEVENTF_LEFTUP = 0x0004;
    private const uint MOUSEEVENTF_VIRTUALDESK = 0x4000;
    private const uint MOUSEEVENTF_ABSOLUTE = 0x8000;
    private const uint KEYEVENTF_KEYUP = 0x0002;
    private const int SM_XVIRTUALSCREEN = 76;
    private const int SM_YVIRTUALSCREEN = 77;
    private const int SM_CXVIRTUALSCREEN = 78;
    private const int SM_CYVIRTUALSCREEN = 79;
    private const int SW_RESTORE = 9;

    [DllImport("user32.dll", SetLastError = true)]
    private static extern uint SendInput(uint nInputs, INPUT[] pInputs, int cbSize);

    [DllImport("user32.dll")]
    private static extern int GetSystemMetrics(int nIndex);

    [DllImport("user32.dll")]
    private static extern bool SetForegroundWindow(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);

    [DllImport("user32.dll")]
    private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

    [DllImport("kernel32.dll")]
    private static extern uint GetCurrentThreadId();

    [DllImport("user32.dll")]
    private static extern bool BringWindowToTop(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern bool IsIconic(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

    [DllImport("user32.dll")]
    private static extern bool GetClientRect(IntPtr hWnd, out RECT lpRect);

    [DllImport("user32.dll")]
    private static extern bool ClientToScreen(IntPtr hWnd, ref POINT lpPoint);

    [DllImport("user32.dll")]
    private static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern short VkKeyScan(char ch);

    [StructLayout(LayoutKind.Sequential)]
    private struct INPUT
    {
        public uint type;
        public MOUSEINPUT mi;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct MOUSEINPUT
    {
        public int dx;
        public int dy;
        public uint mouseData;
        public uint dwFlags;
        public uint time;
        public UIntPtr dwExtraInfo;
    }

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
