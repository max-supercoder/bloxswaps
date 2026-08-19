using System.Diagnostics;
using System.Runtime.InteropServices;
using BloxSwaps.BotAgent.Core.Sandbox;

namespace BloxSwaps.BotAgent.Sandbox;

internal static class AppDataSandbox
{
    public static void Prepare(SandboxLayout layout)
    {
        Directory.CreateDirectory(layout.RobloxRoot);
        Directory.CreateDirectory(Path.GetDirectoryName(layout.CefCookiesDb)!);

        var human = SandboxLayout.HumanRobloxRoot();
        TryJunction(layout.VersionsJunction, Path.Combine(human, "Versions"));
        TryJunction(layout.ClientSettingsJunction, Path.Combine(human, "ClientSettings"));
    }

    private static void TryJunction(string linkPath, string targetPath)
    {
        if (!Directory.Exists(targetPath))
            return;
        if (Directory.Exists(linkPath) || File.Exists(linkPath))
            return;

        var psi = new ProcessStartInfo
        {
            FileName = "cmd.exe",
            Arguments = $"/c mklink /J \"{linkPath}\" \"{targetPath}\"",
            CreateNoWindow = true,
            UseShellExecute = false,
        };
        using var process = Process.Start(psi);
        process?.WaitForExit(5000);
    }
}

internal static class RobloxLauncher
{
    public static Process Launch(string placeId, string linkCode, string authTicket)
    {
        var uri = RobloxLaunchUri.Build(placeId, linkCode, authTicket);
        var launcher = TryFindLauncherExe();
        if (launcher is not null)
        {
            var start = new ProcessStartInfo
            {
                FileName = launcher,
                Arguments = uri,
                UseShellExecute = true,
            };
            return Process.Start(start)
                ?? throw new InvalidOperationException("Failed to start RobloxPlayerLauncher.exe.");
        }

        var cmd = new ProcessStartInfo
        {
            FileName = "cmd.exe",
            Arguments = "/c start \"\" \"" + uri + "\"",
            UseShellExecute = false,
            CreateNoWindow = true,
            WindowStyle = ProcessWindowStyle.Hidden,
        };
        return Process.Start(cmd)
            ?? throw new InvalidOperationException("Failed to start roblox-player protocol launch.");
    }

    private static string? TryFindLauncherExe()
    {
        var versions = Path.Combine(SandboxLayout.HumanRobloxRoot(), "Versions");
        if (!Directory.Exists(versions))
            return null;

        return Directory.GetDirectories(versions)
            .SelectMany(dir => new[]
            {
                Path.Combine(dir, "RobloxPlayerLauncher.exe"),
                Path.Combine(dir, "RobloxPlayerBeta.exe"),
            })
            .Where(File.Exists)
            .OrderByDescending(File.GetCreationTimeUtc)
            .FirstOrDefault();
    }
}

internal static class WindowFinder
{
    // Protocol / bootstrapper pid often exits; the visible Player is a later RobloxPlayerBeta.
    public static IntPtr WaitForSingleHwnd(int processId, TimeSpan timeout)
    {
        var deadline = DateTime.UtcNow + timeout;
        while (DateTime.UtcNow < deadline)
        {
            var hwnd = TryHwnd(processId) ?? TryAnyPlayerHwnd();
            if (hwnd is { } found && found != IntPtr.Zero)
                return found;

            Thread.Sleep(400);
        }

        throw new TimeoutException(
            $"No Roblox HWND within {timeout}. Launcher pid {processId} may have handed off. Close other Players and retry.");
    }

    public static bool TryFindExistingPlayer(out IntPtr hwnd, out int processId)
    {
        hwnd = IntPtr.Zero;
        processId = 0;
        var pids = new HashSet<int>();
        foreach (var process in Process.GetProcessesByName("RobloxPlayerBeta"))
        {
            try
            {
                if (!process.HasExited)
                    pids.Add(process.Id);
            }
            finally
            {
                process.Dispose();
            }
        }

        Console.WriteLine("[attach] RobloxPlayerBeta pids=" + (pids.Count == 0 ? "(none)" : string.Join(",", pids)));
        if (pids.Count == 0)
            return false;

        IntPtr bestHwnd = IntPtr.Zero;
        var bestPid = 0;
        var bestArea = 0;
        EnumWindows((candidate, _) =>
        {
            GetWindowThreadProcessId(candidate, out var pid);
            if (!pids.Contains((int)pid))
                return true;
            if (!GetClientRect(candidate, out var rect))
                return true;
            var width = rect.Right - rect.Left;
            var height = rect.Bottom - rect.Top;
            var vis = IsWindowVisible(candidate);
            Console.WriteLine($"[attach] hwnd={candidate} pid={pid} vis={vis} client={width}x{height}");
            if (!vis || width < 800 || height < 450)
                return true;
            var area = width * height;
            if (area > bestArea)
            {
                bestArea = area;
                bestHwnd = candidate;
                bestPid = (int)pid;
            }

            return true;
        }, IntPtr.Zero);

        if (bestHwnd == IntPtr.Zero)
            return false;
        hwnd = bestHwnd;
        processId = bestPid;
        return true;
    }

    private static IntPtr? TryHwnd(int processId)
    {
        try
        {
            using var process = Process.GetProcessById(processId);
            process.Refresh();
            if (process.HasExited)
                return null;
            var hwnd = process.MainWindowHandle;
            return IsUsablePlayerHwnd(hwnd) ? hwnd : null;
        }
        catch (ArgumentException)
        {
            return null;
        }
    }

    private static IntPtr? TryAnyPlayerHwnd() =>
        TryFindExistingPlayer(out var hwnd, out _) ? hwnd : null;

    private static bool IsUsablePlayerHwnd(IntPtr hwnd)
    {
        if (hwnd == IntPtr.Zero || !IsWindowVisible(hwnd))
            return false;
        if (!GetClientRect(hwnd, out var rect))
            return false;
        var width = rect.Right - rect.Left;
        var height = rect.Bottom - rect.Top;
        return width >= 800 && height >= 450;
    }

    private delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);

    [DllImport("user32.dll")]
    private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool IsWindowVisible(IntPtr hWnd);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool GetClientRect(IntPtr hWnd, out RECT lpRect);

    [StructLayout(LayoutKind.Sequential)]
    private struct RECT
    {
        public int Left;
        public int Top;
        public int Right;
        public int Bottom;
    }
}

