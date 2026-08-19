using System.Text.Json;
using System.Text.Json.Nodes;
using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core.Protocol;

namespace BloxSwaps.BotAgent.Tests;

public class ProtocolTests
{
    private const string BotId = "123456789";
    private const string Token = "test-auth-token";

    [Fact]
    public void OnConnect_includes_id_authToken_and_botId()
    {
        using var doc = JsonDocument.Parse(MessageFactory.OnConnect(BotId, Token, "job-1"));
        var root = doc.RootElement;
        Assert.Equal("on_connect", root.GetProperty("type").GetString());
        Assert.Equal(BotId, root.GetProperty("id").GetString());
        Assert.Equal(BotId, root.GetProperty("botId").GetString());
        Assert.Equal(Token, root.GetProperty("authToken").GetString());
        Assert.Equal("job-1", root.GetProperty("jobId").GetString());
    }

    [Fact]
    public void OnConnect_omits_jobId_when_absent()
    {
        using var doc = JsonDocument.Parse(MessageFactory.OnConnect(BotId, Token));
        Assert.False(doc.RootElement.TryGetProperty("jobId", out _));
    }

    [Fact]
    public void BotActionResponse_echoes_the_same_messageId()
    {
        const string messageId = "msg_live_42";
        var json = MessageFactory.BotActionResponse(BotId, messageId, true, MessageFactory.ActionData("accept_trade", new JsonObject()));
        using var doc = JsonDocument.Parse(json);
        Assert.Equal("bot_action_response", doc.RootElement.GetProperty("type").GetString());
        Assert.Equal(messageId, doc.RootElement.GetProperty("messageId").GetString());
        Assert.True(doc.RootElement.GetProperty("success").GetBoolean());
        Assert.Equal("accept_trade", doc.RootElement.GetProperty("data").GetProperty("action").GetString());
    }

    [Fact]
    public void IncomingDispatcher_stores_currentBotTradeId()
    {
        var dispatcher = new IncomingDispatcher();
        dispatcher.HandleJson("""{"type":"bot_state_update","currentBotTradeId":77}""");
        Assert.Equal(77, dispatcher.CurrentBotTradeId);
        dispatcher.HandleJson("""{"type":"bot_state_update","currentBotTradeId":null}""");
        Assert.Null(dispatcher.CurrentBotTradeId);
        dispatcher.HandleJson("""{"type":"bot_state_update"}""");
        Assert.Null(dispatcher.CurrentBotTradeId);
    }

    [Fact]
    public void IncomingDispatcher_raises_bot_action_with_original_messageId()
    {
        var dispatcher = new IncomingDispatcher();
        BotActionEnvelope? seen = null;
        dispatcher.BotActionReceived += env => seen = env;
        dispatcher.HandleJson("""
            {"type":"bot_action","messageId":"msg_abc","botId":"123","action":"decline_trade","data":{"targetUserId":9}}
            """);
        Assert.NotNull(seen);
        Assert.Equal("msg_abc", seen!.MessageId);
        Assert.Equal("decline_trade", seen.Action);
        Assert.Equal(9, seen.Data.GetProperty("targetUserId").GetInt32());
    }

    [Fact]
    public void PlayerJoined_includes_username_and_numeric_playerId()
    {
        var json = MessageFactory.PlayerJoined(
            BotId,
            new ObservedPlayerDto
            {
                Username = "canc2087",
                DisplayName = "canc2087",
                UserId = 999,
                IsLoaded = true,
            });
        using var doc = JsonDocument.Parse(json);
        Assert.Equal("player_joined", doc.RootElement.GetProperty("type").GetString());
        Assert.Equal("canc2087", doc.RootElement.GetProperty("username").GetString());
        Assert.Equal(999, doc.RootElement.GetProperty("playerId").GetInt64());
    }

    [Fact]
    public void TradeUpdated_uses_named_items_only_when_caller_builds_it()
    {
        var json = MessageFactory.TradeUpdated(
            BotId,
            "55",
            [new() { Name = "Shadow", Quantity = 1, Category = "Weapons" }],
            [],
            12);
        using var doc = JsonDocument.Parse(json);
        Assert.Equal("trade_updated", doc.RootElement.GetProperty("type").GetString());
        Assert.Equal("Shadow", doc.RootElement.GetProperty("userItems")[0].GetProperty("name").GetString());
    }
}
