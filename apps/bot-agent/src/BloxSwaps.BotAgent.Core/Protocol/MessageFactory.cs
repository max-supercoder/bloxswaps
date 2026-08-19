using System.Text.Json;
using System.Text.Json.Nodes;
using BloxSwaps.BotAgent.Contracts;

namespace BloxSwaps.BotAgent.Core.Protocol;

/// <summary>
/// Builds outbound /bot JSON matching Lua websocket.luau + Nest Zod schemas.
/// </summary>
public static class MessageFactory
{
    public static string OnConnect(string botId, string authToken, string? jobId = null)
    {
        var node = Base(botId, "on_connect");
        node["id"] = botId;
        node["authToken"] = authToken;
        if (!string.IsNullOrWhiteSpace(jobId))
            node["jobId"] = jobId;
        return node.ToJsonString(AgentJson.Options);
    }

    public static string BotActionResponse(
        string botId,
        string messageId,
        bool success,
        JsonNode? data = null,
        string? error = null)
    {
        var node = Base(botId, "bot_action_response");
        node["messageId"] = messageId;
        node["success"] = success;
        if (data is not null)
            node["data"] = data;
        if (!string.IsNullOrWhiteSpace(error))
            node["error"] = error;
        return node.ToJsonString(AgentJson.Options);
    }

    public static string TradeStarted(
        string botId,
        string userId,
        string username,
        IReadOnlyList<InventoryItemDto>? userInventory = null,
        IReadOnlyList<InventoryItemDto>? botInventory = null)
    {
        var node = Base(botId, "trade_started");
        node["userId"] = userId;
        node["username"] = username;
        var gameData = new JsonObject();
        if (userInventory is not null)
            gameData["userInventory"] = ItemsMap(userInventory);
        if (botInventory is not null)
            gameData["botInventory"] = ItemsMap(botInventory);
        node["gameData"] = gameData;
        return node.ToJsonString(AgentJson.Options);
    }

    public static string TradeUpdated(
        string botId,
        string userId,
        IReadOnlyList<TradeItemDto> userItems,
        IReadOnlyList<TradeItemDto> botItems,
        int? botTradeId)
    {
        var node = Base(botId, "trade_updated");
        node["userId"] = userId;
        node["userItems"] = TradeItems(userItems);
        node["botItems"] = TradeItems(botItems);
        if (botTradeId is not null)
            node["botTradeId"] = botTradeId.Value;
        return node.ToJsonString(AgentJson.Options);
    }

    public static string TradeAcceptRequested(
        string botId,
        int botTradeId,
        string userId,
        IReadOnlyList<TradeItemDto> userItems,
        IReadOnlyList<TradeItemDto> botItems)
    {
        var node = Base(botId, "trade_accept_requested");
        node["botTradeId"] = botTradeId;
        node["userId"] = userId;
        node["tradeItems"] = new JsonObject
        {
            ["userItems"] = TradeItems(userItems),
            ["botItems"] = TradeItems(botItems),
        };
        return node.ToJsonString(AgentJson.Options);
    }

    public static string TradeCompleted(
        string botId,
        int? botTradeId,
        string? userId,
        IReadOnlyList<TradeItemDto>? receivedItems,
        IReadOnlyList<TradeItemDto>? userItems,
        IReadOnlyList<TradeItemDto>? botItems)
    {
        var node = Base(botId, "trade_completed");
        if (botTradeId is not null)
            node["botTradeId"] = botTradeId.Value;
        if (!string.IsNullOrWhiteSpace(userId))
            node["userId"] = userId;
        if (receivedItems is not null)
            node["receivedItems"] = TradeItems(receivedItems);
        if (userItems is not null && botItems is not null)
        {
            node["tradeItems"] = new JsonObject
            {
                ["userItems"] = TradeItems(userItems),
                ["botItems"] = TradeItems(botItems),
            };
        }

        return node.ToJsonString(AgentJson.Options);
    }

    public static string TradeCancelled(string botId, int? botTradeId)
    {
        var node = Base(botId, "trade_cancelled");
        if (botTradeId is not null)
            node["botTradeId"] = botTradeId.Value;
        return node.ToJsonString(AgentJson.Options);
    }

    public static string DisconnectModal(string botId, string? reason = null, string? title = null, string? body = null)
    {
        var node = Base(botId, "disconnect_modal");
        if (!string.IsNullOrWhiteSpace(reason))
            node["reason"] = reason;
        if (!string.IsNullOrWhiteSpace(title))
            node["title"] = title;
        if (!string.IsNullOrWhiteSpace(body))
            node["body"] = body;
        return node.ToJsonString(AgentJson.Options);
    }

    public static string PlayerJoined(string botId, ObservedPlayerDto player)
    {
        var node = Base(botId, "player_joined");
        node["displayName"] = player.DisplayName;
        node["username"] = player.Username;
        node["playerId"] = player.UserId;
        return node.ToJsonString(AgentJson.Options);
    }

    public static string PlayerLeft(string botId, ObservedPlayerDto player)
    {
        var node = Base(botId, "player_left");
        node["displayName"] = player.DisplayName;
        node["username"] = player.Username;
        node["playerId"] = player.UserId;
        return node.ToJsonString(AgentJson.Options);
    }

    public static string DebugLog(string botId, string level, params string[] args)
    {
        var node = Base(botId, "debug_log");
        node["level"] = level;
        var array = new JsonArray();
        foreach (var arg in args)
            array.Add(arg);
        node["args"] = array;
        return node.ToJsonString(AgentJson.Options);
    }

    public static JsonObject ActionData(string action, JsonObject extra)
    {
        extra["action"] = action;
        return extra;
    }

    public static JsonArray ItemsMap(IEnumerable<InventoryItemDto> items)
    {
        var array = new JsonArray();
        foreach (var item in items)
        {
            array.Add(new JsonObject
            {
                ["inGameName"] = item.InGameName,
                ["type"] = item.Type,
                ["quantity"] = item.Quantity,
            });
        }

        return array;
    }

    public static JsonArray TradeItems(IEnumerable<TradeItemDto> items)
    {
        var array = new JsonArray();
        foreach (var item in items)
        {
            array.Add(new JsonObject
            {
                ["name"] = item.Name,
                ["quantity"] = item.Quantity,
                ["category"] = item.Category,
            });
        }

        return array;
    }

    private static JsonObject Base(string botId, string type) =>
        new()
        {
            ["type"] = type,
            ["botId"] = botId,
        };

    public static JsonDocument Parse(string json) => JsonDocument.Parse(json);
}
