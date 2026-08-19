using System.Text;
using System.Text.Json;

namespace BloxSwaps.BotAgent.Capture;

internal static class DebugAgentLog
{
    private const string SessionId = "7bfa5b";
    private const string LogPath = @"c:\Users\AIT\Documents\GitHub\bloxswaps\debug-7bfa5b.log";

    public static void Write(string hypothesisId, string location, string message, object data)
    {
        // #region agent log
        try
        {
            var payload = new Dictionary<string, object?>
            {
                ["sessionId"] = SessionId,
                ["runId"] = "wgc-dxgi-iid",
                ["hypothesisId"] = hypothesisId,
                ["location"] = location,
                ["message"] = message,
                ["data"] = data,
                ["timestamp"] = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),
            };
            File.AppendAllText(
                LogPath,
                JsonSerializer.Serialize(payload) + Environment.NewLine,
                Encoding.UTF8);
        }
        catch
        {
            // ignore debug log IO
        }
        // #endregion
    }
}
