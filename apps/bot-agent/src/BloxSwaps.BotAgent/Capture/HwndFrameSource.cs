using BloxSwaps.BotAgent.Core;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Capture;

/// <summary>
/// HWND-scoped Windows.Graphics.Capture. If WGC fails, halt — never PrintWindow.
/// </summary>
internal sealed class HwndFrameSource : IFrameSource, IDisposable
{
    public HwndFrameSource(IntPtr hwnd)
    {
        WindowsGraphicsCapture? created;
        try
        {
            created = WindowsGraphicsCapture.TryCreate(hwnd);
        }
        catch (Exception ex)
        {
            throw CaptureBackendPolicy.Halt(ex);
        }

        _wgc = created ?? throw CaptureBackendPolicy.Halt(detail: "Windows.Graphics.Capture is unsupported or returned null");
        LastBackend = "WGC";
    }

    private readonly WindowsGraphicsCapture _wgc;
    private readonly object _captureGate = new();

    public string LastBackend { get; private set; }

    public RgbImage Capture()
    {
        // Vision tick and Nest-action handlers capture concurrently; the shared
        // ID3D11DeviceContext in WindowsGraphicsCapture is not thread-safe.
        lock (_captureGate)
        {
            Exception? last = null;
            for (var i = 0; i < 15; i++)
            {
                try
                {
                    var frame = _wgc.TryCapture();
                    if (frame is not null)
                        return frame;
                }
                catch (Exception ex)
                {
                    last = ex;
                }

                Thread.Sleep(40);
            }

            throw CaptureBackendPolicy.Halt(
                last,
                last is null ? "Windows.Graphics.Capture produced no frame" : null);
        }
    }

    public void Dispose() => _wgc.Dispose();
}
