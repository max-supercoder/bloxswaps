using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Tests;

public class SceneClassifierTests
{
    [Theory]
    [InlineData(SceneKind.Lobby)]
    [InlineData(SceneKind.TradeWindow)]
    [InlineData(SceneKind.TradeRequest)]
    [InlineData(SceneKind.Disconnect)]
    [InlineData(SceneKind.Inventory)]
    [InlineData(SceneKind.Loading)]
    [InlineData(SceneKind.DeviceSelect)]
    public void Classifies_synthetic_marker_bar(SceneKind kind)
    {
        var frame = SceneClassifier.StampMarker(RgbImage.Solid(320, 180, 20, 20, 20), kind);
        Assert.Equal(kind, SceneClassifier.Classify(frame));
    }

    [Fact]
    public void Placeholder_frames_are_unknown()
    {
        var tiny = RgbImage.Solid(1, 1, 0, 0, 0);
        Assert.Equal(SceneKind.Unknown, SceneClassifier.Classify(tiny));
    }

    [Fact]
    public void DeviceSelect_only_from_ocr_when_gui_text_present()
    {
        var lobby = SceneClassifier.StampMarker(RgbImage.Solid(320, 180, 20, 20, 20), SceneKind.Lobby);
        Assert.Equal(SceneKind.Lobby, SceneClassifier.Classify(lobby, "Murder Mystery 2"));
        var unmarked = RgbImage.Solid(320, 180, 80, 80, 80);
        Assert.Equal(SceneKind.DeviceSelect, SceneClassifier.Classify(unmarked, "Tablet  Computer"));
    }

    [Fact]
    public void Dark_unmarked_frame_is_unknown_not_disconnect_or_lobby()
    {
        var dark = RgbImage.Solid(320, 180, 10, 10, 10);
        Assert.Equal(SceneKind.Unknown, SceneClassifier.Classify(dark));
        Assert.NotEqual(SceneKind.Disconnect, SceneClassifier.Classify(dark));
    }

    [Fact]
    public void Priority_disconnect_then_request_then_trade_then_lobby()
    {
        var unmarked = RgbImage.Solid(320, 180, 80, 80, 80);
        Assert.Equal(SceneKind.Disconnect, SceneClassifier.Classify(unmarked, "Error 277  Reconnect"));
        Assert.Equal(SceneKind.Disconnect, SceneClassifier.Classify(unmarked, "Reconnect\nLeave"));
        Assert.Equal(
            SceneKind.TradeRequest,
            SceneClassifier.Classify(unmarked, "NEW TRADE REQUEST FROM: canc2087\nAccept\nDecline"));
        Assert.Equal(
            SceneKind.TradeWindow,
            SceneClassifier.Classify(unmarked, "Your Offer\nTheir Offer\nAccept\nDecline"));
        Assert.Equal(SceneKind.Lobby, SceneClassifier.Classify(unmarked, "Server  Modes  Radio"));
        Assert.Equal(SceneKind.Unknown, SceneClassifier.Classify(unmarked, "Murder Mystery 2"));
        Assert.Equal(
            SceneKind.TradeWindow,
            SceneClassifier.Classify(unmarked, "Your Offer\nTheir Offer\nAccet\nDeclne"));
        Assert.Equal(
            SceneKind.TradeRequest,
            SceneClassifier.Classify(unmarked, "NEW TRADE REQUST FROM: canc2087\nAcce t\nDecline"));
    }

    [Fact]
    public void Disconnect_from_ocr_error_277_copy()
    {
        var unmarked = RgbImage.Solid(320, 180, 80, 80, 80);
        Assert.Equal(
            SceneKind.Disconnect,
            SceneClassifier.Classify(unmarked, "Disconnected\nPlease check your internet connection and try again.\n(Error Code: 277)\nLeave  Reconnect"));
    }

    [Theory]
    [InlineData("NEW TRADE REQUEST FROM:\ncanc2087\nAccept\nDecline")]
    [InlineData("NEW TRADE\nREQUEST FROM:\ncanc2087\nAccept\nDecline")]
    [InlineData("canc2087 wants to trade")]
    [InlineData("Accept  Decline\nTrade Requests: ON")]
    [InlineData("someone sent you a trade request")]
    public void TradeRequest_from_mm2_sidebar_ocr(string ocr)
    {
        var unmarked = RgbImage.Solid(320, 180, 80, 80, 80);
        Assert.Equal(SceneKind.TradeRequest, SceneClassifier.Classify(unmarked, ocr));
    }

    [Fact]
    public void TradeWindow_still_needs_offer_with_accept_and_decline()
    {
        var unmarked = RgbImage.Solid(320, 180, 80, 80, 80);
        Assert.Equal(
            SceneKind.TradeWindow,
            SceneClassifier.Classify(unmarked, "Your Offer\nTheir Offer\nAccept\nDecline"));
    }

    [Fact]
    public void TradeWindow_from_their_offer_without_accept_decline()
    {
        var unmarked = RgbImage.Solid(320, 180, 80, 80, 80);
        Assert.Equal(SceneKind.TradeWindow, SceneClassifier.Classify(unmarked, "THEIR OFFER canc2087"));
        Assert.Equal(SceneKind.TradeWindow, SceneClassifier.Classify(unmarked, "Your Offer\ncanc2087"));
        Assert.Equal(SceneKind.Unknown, SceneClassifier.Classify(unmarked, "canc2087"));
    }

    [Fact]
    public void Non_uniform_gold_hud_is_not_a_trade_request_stamp()
    {
        var frame = RgbImage.Solid(320, 180, 30, 34, 48);
        var (mr, mg, mb, _) = SceneClassifier.MarkerColors.First(m => m.Kind == SceneKind.TradeRequest);
        for (var y = 0; y < 16; y++)
        {
            for (var x = 0; x < frame.Width; x++)
            {
                if (x % 10 == 0)
                    frame.SetPixel(x, y, 40, 90, 210);
                else
                    frame.SetPixel(x, y, mr, mg, mb);
            }
        }

        Assert.Equal(SceneKind.Unknown, SceneClassifier.Classify(frame));
        Assert.False(SceneClassifier.HasDebugMarker(frame));
        Assert.Equal(SceneKind.Lobby, SceneClassifier.Classify(frame, "Server  Modes  Radio"));
        Assert.Equal(SceneKind.Inventory, SceneClassifier.Classify(frame, "Inventory\nWeapons"));
    }

    [Fact]
    public void Trade_requests_setting_alone_is_lobby()
    {
        var unmarked = RgbImage.Solid(320, 180, 80, 80, 80);
        Assert.Equal(
            SceneKind.Lobby,
            SceneClassifier.Classify(unmarked, "Trade Requests: ON\nClick on a player to trade"));
    }

    [Fact]
    public void Player_join_copy_with_trade_requests_on_is_lobby()
    {
        var unmarked = RgbImage.Solid(320, 180, 80, 80, 80);
        Assert.Equal(
            SceneKind.Lobby,
            SceneClassifier.Classify(
                unmarked,
                "WAITING FOR YOUR TURN\ncanc2087 joined you\nTrade Requests: ON\nClick on a player to trade"));
    }
}
