using System.Text.Json;
using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core.Actions;
using BloxSwaps.BotAgent.Core.Protocol;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Tests;

public class TradeActionMapperTests
{
    private readonly TradeActionMapper _mapper = new(new UiLayout());

    [Fact]
    public void Add_accept_decline_cancel_map_to_clicks()
    {
        Assert.Equal(ActionOutcomeKind.Clicks, _mapper.Map(Action("accept_trade")).Kind);
        Assert.Equal(ActionOutcomeKind.Clicks, _mapper.Map(Action("decline_trade")).Kind);
        Assert.Equal(ActionOutcomeKind.Clicks, _mapper.Map(Action("cancel_trade")).Kind);
        var accept = _mapper.Map(Action("accept_trade"));
        Assert.Equal(2, accept.Clicks.Count);
        Assert.Equal("accept_trade", accept.Clicks[0].Name);
        Assert.Equal("confirm_accept", accept.Clicks[1].Name);
        Assert.Equal(250, accept.Clicks[1].DelayMs);
        Assert.Equal(accept.Clicks[0].Point.X, accept.Clicks[1].Point.X);
        Assert.True(accept.Clicks[0].Point.Y < _mapper.Layout.DeclineTrade.Y);
    }

    [Fact]
    public void Add_items_queues_nest_names_and_quantities_without_dumping_clicks()
    {
        var add = _mapper.Map(Action("add_items_to_trade", """{"items":[{"name":"Shadow","quantity":2,"category":"Weapons"},{"name":"Gingerblade","quantity":1,"category":"Weapons"}]}"""));
        Assert.Equal(ActionOutcomeKind.QueuedFill, add.Kind);
        Assert.Empty(add.Clicks);
        Assert.Equal(2, add.RequestedItems.Count);
        Assert.Equal("Shadow", add.RequestedItems[0].Name);
        Assert.Equal(2, add.RequestedItems[0].Quantity);
        Assert.Equal("Gingerblade", add.RequestedItems[1].Name);
        Assert.Equal(1, add.RequestedItems[1].Quantity);
    }

    [Fact]
    public void Get_user_inventory_uses_snapshot_kind()
    {
        Assert.Equal(ActionOutcomeKind.InventorySnapshot, _mapper.Map(Action("get_user_inventory")).Kind);
    }

    [Fact]
    public void Send_user_message_fails_soft()
    {
        var mapped = _mapper.Map(Action("send_user_message"));
        var json = _mapper.ResponseJson("1", Action("send_user_message"), mapped, true, null, null, null);
        using var doc = JsonDocument.Parse(json);
        Assert.Equal("msg_1", doc.RootElement.GetProperty("messageId").GetString());
        Assert.False(doc.RootElement.GetProperty("success").GetBoolean());
        Assert.Contains("chat UI", doc.RootElement.GetProperty("error").GetString());
    }

    [Fact]
    public void Get_all_players_returns_observed_ids_not_invented_ones()
    {
        var mapped = _mapper.Map(Action("get_all_players"));
        var json = _mapper.ResponseJson(
            "1",
            Action("get_all_players"),
            mapped,
            true,
            null,
            null,
            [new ObservedPlayerDto { Username = "RealUser", DisplayName = "Real", UserId = 42, IsLoaded = true }]);
        using var doc = JsonDocument.Parse(json);
        var players = doc.RootElement.GetProperty("data").GetProperty("players");
        Assert.Equal(1, players.GetArrayLength());
        Assert.Equal(42, players[0].GetProperty("userId").GetInt64());
        Assert.Equal("RealUser", players[0].GetProperty("username").GetString());
    }

    [Fact]
    public void Send_trade_request_stays_unmapped()
    {
        var mapped = _mapper.Map(Action("send_trade_request"));
        Assert.Equal(ActionOutcomeKind.SoftFail, mapped.Kind);
        Assert.Contains("not mapped", mapped.SoftFailError, StringComparison.OrdinalIgnoreCase);
        Assert.Empty(mapped.Clicks);
    }

    [Fact]
    public void Accept_trade_is_pending_while_accept_region_is_gray()
    {
        var envelope = Action("accept_trade");
        var frame = TradeAcceptUiTests.FrameWithAccept(new UiLayout(), 90, 92, 95);
        var mapped = _mapper.Map(envelope, "YOUR OFFER THEIR OFFER ACCEPT DECLINE", frame: frame);
        Assert.Equal(ActionOutcomeKind.Pending, mapped.Kind);
        Assert.Empty(mapped.Clicks);
        var json = _mapper.ResponseJson("5305925299", envelope, mapped, false, null, null, null);
        using var doc = JsonDocument.Parse(json);
        Assert.Equal("msg_1", doc.RootElement.GetProperty("messageId").GetString());
        Assert.Equal("bot_action_response", doc.RootElement.GetProperty("type").GetString());
        Assert.False(doc.RootElement.GetProperty("success").GetBoolean());
        Assert.True(doc.RootElement.GetProperty("data").GetProperty("pending").GetBoolean());
        Assert.Contains("wait", doc.RootElement.GetProperty("error").GetString(), StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void Accept_trade_clicks_accept_then_confirm_when_region_is_green()
    {
        var envelope = Action("accept_trade");
        var frame = TradeAcceptUiTests.FrameWithAccept(new UiLayout(), 40, 200, 60);
        var mapped = _mapper.Map(envelope, "Please wait (4) before accepting", frame: frame);
        Assert.Equal(ActionOutcomeKind.Clicks, mapped.Kind);
        Assert.Equal(2, mapped.Clicks.Count);
        Assert.Equal("accept_trade", mapped.Clicks[0].Name);
        Assert.Equal(_mapper.Layout.AcceptTrade.X, mapped.Clicks[0].Point.X);
        Assert.Equal(_mapper.Layout.AcceptTrade.Y, mapped.Clicks[0].Point.Y);
        Assert.Equal("confirm_accept", mapped.Clicks[1].Name);
        Assert.Equal(250, mapped.Clicks[1].DelayMs);
        var json = _mapper.ResponseJson("5305925299", envelope, mapped, true, null, null, null);
        using var doc = JsonDocument.Parse(json);
        Assert.Equal("msg_1", doc.RootElement.GetProperty("messageId").GetString());
        Assert.True(doc.RootElement.GetProperty("success").GetBoolean());
    }

    [Fact]
    public void Response_always_reuses_request_messageId()
    {
        var envelope = Action("cancel_trade");
        var json = _mapper.ResponseJson("9", envelope, _mapper.Map(envelope), true, null, null, null);
        using var doc = JsonDocument.Parse(json);
        Assert.Equal("msg_1", doc.RootElement.GetProperty("messageId").GetString());
        Assert.Equal("bot_action_response", doc.RootElement.GetProperty("type").GetString());
    }

    private static BotActionEnvelope Action(string name, string? dataJson = null)
    {
        using var doc = JsonDocument.Parse(dataJson ?? "{}");
        return new BotActionEnvelope
        {
            MessageId = "msg_1",
            Action = name,
            Data = doc.RootElement.Clone(),
        };
    }
}
