using System.Text.Json;

namespace BloxSwaps.BotAgent.Core.Protocol;

public sealed class BotActionEnvelope
{
    public required string MessageId { get; init; }

    public required string Action { get; init; }

    public JsonElement Data { get; init; }
}

/// <summary>
/// Parses Nest → agent frames. Stores currentBotTradeId; surfaces bot_action with the original messageId.
/// JSON null on currentBotTradeId clears the id (Lua parity). A missing key leaves the previous value.
/// </summary>
public sealed class IncomingDispatcher
{
    public int? CurrentBotTradeId { get; private set; }

    public event Action<BotActionEnvelope>? BotActionReceived;

    public event Action<string>? UnknownMessage;

    public void HandleJson(string json)
    {
        using var doc = JsonDocument.Parse(json);
        var root = doc.RootElement;
        if (!root.TryGetProperty("type", out var typeEl))
            return;

        var type = typeEl.GetString();
        switch (type)
        {
            case "bot_state_update":
                ApplyStateUpdate(root);
                break;
            case "bot_action":
                DispatchAction(root);
                break;
            default:
                UnknownMessage?.Invoke(type ?? "");
                break;
        }
    }

    private void ApplyStateUpdate(JsonElement root)
    {
        if (!root.TryGetProperty("currentBotTradeId", out var el))
            return;

        CurrentBotTradeId = el.ValueKind switch
        {
            JsonValueKind.Null => null,
            JsonValueKind.Number when el.TryGetInt32(out var n) => n,
            JsonValueKind.String when int.TryParse(el.GetString(), out var parsed) => parsed,
            _ => CurrentBotTradeId,
        };
    }

    private void DispatchAction(JsonElement root)
    {
        var messageId = ReadString(root, "messageId");
        var action = ReadString(root, "action");
        if (string.IsNullOrEmpty(messageId) || string.IsNullOrEmpty(action))
            return;

        var data = root.TryGetProperty("data", out var dataEl) ? dataEl.Clone() : default;
        BotActionReceived?.Invoke(new BotActionEnvelope
        {
            MessageId = messageId,
            Action = action,
            Data = data,
        });
    }

    private static string ReadString(JsonElement root, string name) =>
        root.TryGetProperty(name, out var el) && el.ValueKind == JsonValueKind.String
            ? el.GetString() ?? ""
            : "";
}
