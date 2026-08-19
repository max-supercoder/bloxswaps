namespace BloxSwaps.BotAgent.Core;

/// <summary>
/// Live capture is Windows.Graphics.Capture only. PrintWindow is out of scope:
/// a black PrintWindow buffer is not a valid scene.
/// </summary>
public static class CaptureBackendPolicy
{
    public const string FailedPrefix = "Capture Failed";

    public static InvalidOperationException Halt(Exception? wgcException = null, string? detail = null)
    {
        var reason = detail
            ?? wgcException?.Message
            ?? "Windows.Graphics.Capture is unavailable";
        return new InvalidOperationException($"{FailedPrefix}: {reason}", wgcException);
    }

    public static bool IsHalt(Exception ex) =>
        ex.Message.StartsWith(FailedPrefix, StringComparison.Ordinal)
        || (ex.InnerException is not null && IsHalt(ex.InnerException));
}
