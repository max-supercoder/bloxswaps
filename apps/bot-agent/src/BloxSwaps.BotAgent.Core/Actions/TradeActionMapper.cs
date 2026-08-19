using System.Text.Json;
using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core.Protocol;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Core.Actions;

public sealed class ClickCommand
{
    public required string Name { get; init; }

    public required NormalizedPoint Point { get; init; }

    public string? TypeText { get; init; }

    public int Repeat { get; init; } = 1;

    public int DelayMs { get; init; }
}

public enum ActionOutcomeKind
{
    Clicks,
    SoftFail,
    Pending,
    InventorySnapshot,
    ObservedPlayers,
    QueuedFill,
}

public sealed class MappedAction
{
    public required string Action { get; init; }

    public required ActionOutcomeKind Kind { get; init; }

    public IReadOnlyList<ClickCommand> Clicks { get; init; } = [];

    public string? SoftFailError { get; init; }

    public IReadOnlyList<TradeItemDto> RequestedItems { get; init; } = [];
}

/// <summary>
/// Maps Nest bot_action names onto HWND clicks. Chat is fail-soft. get_all_players is not invented ids.
/// </summary>
public sealed class TradeActionMapper
{
    public TradeActionMapper(UiLayout layout)
    {
        Layout = layout;
    }

    public UiLayout Layout { get; }

    public MappedAction Map(
        BotActionEnvelope envelope,
        string? ocrText = null,
        RgbImage? frame = null)
    {
        return envelope.Action switch
        {
            "add_items_to_trade" => MapAddItems(envelope),
            "accept_trade" => MapAcceptTrade(frame, ocrText),
            "decline_trade" => Clicks("decline_trade", new ClickCommand
            {
                Name = "decline_trade",
                Point = Layout.DeclineTrade,
            }),
            "cancel_trade" => Clicks("cancel_trade", new ClickCommand
            {
                Name = "cancel_trade",
                Point = Layout.CancelTrade,
            }),
            "get_user_inventory" => new MappedAction
            {
                Action = "get_user_inventory",
                Kind = ActionOutcomeKind.InventorySnapshot,
                Clicks =
                [
                    new ClickCommand { Name = "inventory_open", Point = Layout.InventoryOpen },
                ],
            },
            "send_user_message" => new MappedAction
            {
                Action = "send_user_message",
                Kind = ActionOutcomeKind.SoftFail,
                SoftFailError = "chat UI not automated",
            },
            "get_all_players" => new MappedAction
            {
                Action = "get_all_players",
                Kind = ActionOutcomeKind.ObservedPlayers,
            },
            "send_trade_request" => new MappedAction
            {
                Action = "send_trade_request",
                Kind = ActionOutcomeKind.SoftFail,
                SoftFailError = "send_trade_request is not mapped on the vision path",
            },
            _ => new MappedAction
            {
                Action = envelope.Action,
                Kind = ActionOutcomeKind.SoftFail,
                SoftFailError = $"unhandled bot_action '{envelope.Action}'",
            },
        };
    }

    public string ResponseJson(
        string botId,
        BotActionEnvelope envelope,
        MappedAction mapped,
        bool clickSuccess,
        IReadOnlyList<InventoryItemDto>? inventory,
        string? playerName,
        IReadOnlyList<ObservedPlayerDto>? observedPlayers)
    {
        if (mapped.Kind == ActionOutcomeKind.SoftFail)
        {
            var failData = MessageFactory.ActionData(mapped.Action, new System.Text.Json.Nodes.JsonObject
            {
                ["error"] = mapped.SoftFailError,
            });
            return MessageFactory.BotActionResponse(botId, envelope.MessageId, false, failData, mapped.SoftFailError);
        }

        if (mapped.Kind == ActionOutcomeKind.Pending)
        {
            var pendingData = MessageFactory.ActionData(mapped.Action, new System.Text.Json.Nodes.JsonObject
            {
                ["pending"] = true,
            });
            return MessageFactory.BotActionResponse(
                botId,
                envelope.MessageId,
                false,
                pendingData,
                mapped.SoftFailError ?? "Please wait before accepting");
        }

        if (mapped.Kind == ActionOutcomeKind.ObservedPlayers)
        {
            var players = observedPlayers ?? [];
            var array = new System.Text.Json.Nodes.JsonArray();
            foreach (var player in players)
            {
                array.Add(new System.Text.Json.Nodes.JsonObject
                {
                    ["displayName"] = player.DisplayName,
                    ["username"] = player.Username,
                    ["userId"] = player.UserId,
                    ["isLoaded"] = player.IsLoaded,
                });
            }

            var data = MessageFactory.ActionData("get_all_players", new System.Text.Json.Nodes.JsonObject
            {
                ["players"] = array,
            });
            return MessageFactory.BotActionResponse(botId, envelope.MessageId, true, data);
        }

        if (mapped.Kind == ActionOutcomeKind.InventorySnapshot)
        {
            var items = inventory ?? [];
            var data = MessageFactory.ActionData("get_user_inventory", new System.Text.Json.Nodes.JsonObject
            {
                ["items"] = MessageFactory.ItemsMap(items),
                ["playerName"] = playerName ?? "",
            });
            return MessageFactory.BotActionResponse(botId, envelope.MessageId, true, data);
        }

        if (mapped.Action == "add_items_to_trade")
        {
            var total = mapped.RequestedItems.Sum(i => i.Quantity);
            var added = clickSuccess ? total : 0;
            var data = MessageFactory.ActionData("add_items_to_trade", new System.Text.Json.Nodes.JsonObject
            {
                ["itemsAdded"] = added,
                ["itemsFailed"] = total - added,
                ["totalItems"] = total,
            });
            return MessageFactory.BotActionResponse(botId, envelope.MessageId, clickSuccess, data, clickSuccess ? null : "clicks failed");
        }

        var extra = MessageFactory.ActionData(mapped.Action, new System.Text.Json.Nodes.JsonObject());
        return MessageFactory.BotActionResponse(botId, envelope.MessageId, clickSuccess, extra, clickSuccess ? null : "clicks failed");
    }

    private MappedAction MapAddItems(BotActionEnvelope envelope)
    {
        var items = ReadTradeItems(envelope.Data);
        if (items.Count == 0)
        {
            return new MappedAction
            {
                Action = "add_items_to_trade",
                Kind = ActionOutcomeKind.SoftFail,
                SoftFailError = "No items provided for add_items_to_trade",
            };
        }

        return new MappedAction
        {
            Action = "add_items_to_trade",
            Kind = ActionOutcomeKind.QueuedFill,
            RequestedItems = items,
        };
    }

    private static MappedAction Clicks(string action, params ClickCommand[] clicks) =>
        new()
        {
            Action = action,
            Kind = ActionOutcomeKind.Clicks,
            Clicks = clicks,
        };

    public static IReadOnlyList<TradeItemDto> ReadTradeItems(JsonElement data)
    {
        if (data.ValueKind is JsonValueKind.Undefined or JsonValueKind.Null)
            return [];
        if (!data.TryGetProperty("items", out var items) || items.ValueKind != JsonValueKind.Array)
            return [];

        var list = new List<TradeItemDto>();
        foreach (var el in items.EnumerateArray())
        {
            var name = el.TryGetProperty("name", out var n) ? n.GetString() ?? "" : "";
            if (string.IsNullOrWhiteSpace(name))
                continue;
            var quantity = 1;
            if (el.TryGetProperty("quantity", out var q) && q.TryGetInt32(out var qty))
                quantity = qty;
            var category = el.TryGetProperty("category", out var c) ? c.GetString() ?? "Weapons" : "Weapons";
            var itemId = el.TryGetProperty("itemId", out var idEl) ? idEl.GetString() : null;
            if (string.IsNullOrWhiteSpace(itemId) && el.TryGetProperty("id", out var id2))
                itemId = id2.GetString();
            list.Add(new TradeItemDto { Name = name, Quantity = quantity, Category = category, ItemId = itemId });
        }

        return list;
    }

    private MappedAction MapAcceptTrade(RgbImage? frame, string? ocrText)
    {
        if (frame is not null && TradeAcceptUi.IsCooldown(frame, Layout))
        {
            return new MappedAction
            {
                Action = "accept_trade",
                Kind = ActionOutcomeKind.Pending,
                SoftFailError = "Please wait before accepting",
            };
        }

        var point = Layout.AcceptTrade;
        if (!string.IsNullOrWhiteSpace(ocrText) && TradeAcceptUi.IsConfirmPrompt(ocrText))
        {
            return Clicks("accept_trade", new ClickCommand
            {
                Name = "confirm_accept",
                Point = point,
            });
        }

        return Clicks("accept_trade",
            new ClickCommand
            {
                Name = "accept_trade",
                Point = point,
            },
            new ClickCommand
            {
                Name = "confirm_accept",
                Point = Layout.ConfirmAccept,
                DelayMs = 250,
            });
    }
}
