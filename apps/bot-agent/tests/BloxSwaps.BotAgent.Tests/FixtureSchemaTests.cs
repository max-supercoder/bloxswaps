using System.Text.Json;
using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Tests;

public class FixtureSchemaTests
{
    [Fact]
    public void Every_scene_folder_has_expected_json_matching_schema_fields()
    {
        var root = FixtureCatalog.FindFixturesRoot();
        var dirs = FixtureCatalog.SceneDirectories(root).ToArray();
        Assert.True(dirs.Length >= 8, "expected lobby/trade/disconnect/inventory fixture folders");

        foreach (var dir in dirs)
        {
            var expectation = FixtureCatalog.LoadExpectation(dir);
            Assert.False(string.IsNullOrWhiteSpace(expectation.Scene));
            Assert.NotEqual(SceneKind.Unknown, SceneClassifier.ParseName(expectation.Scene));
            var png = FixtureCatalog.FramePath(dir);
            Assert.NotNull(png);
            var image = RgbImage.LoadPng(png!);
            if (image.IsPlaceholder)
                continue;
            if (!SceneClassifier.HasDebugMarker(image))
                continue;
            var classified = SceneClassifier.Classify(image);
            Assert.Equal(SceneClassifier.ParseName(expectation.Scene), classified);
        }
    }

    [Fact]
    public void Schema_file_exists_and_is_json()
    {
        var root = FixtureCatalog.FindFixturesRoot();
        using var doc = JsonDocument.Parse(File.ReadAllText(Path.Combine(root, "schema.json")));
        Assert.Equal("object", doc.RootElement.GetProperty("type").GetString());
        Assert.Contains("scene", doc.RootElement.GetProperty("required").EnumerateArray().Select(e => e.GetString()));
    }

    [Fact]
    public void Ui_layout_json_has_accept_above_decline_same_column()
    {
        var root = FixtureCatalog.FindFixturesRoot();
        var json = File.ReadAllText(Path.Combine(root, "ui-layout.json"));
        var layout = JsonSerializer.Deserialize<UiLayout>(json, AgentJson.Options);
        Assert.NotNull(layout);
        Assert.Equal(layout.AcceptTrade.X, layout.DeclineTrade.X);
        Assert.True(layout.AcceptTrade.Y < layout.DeclineTrade.Y);
        Assert.Equal(layout.AcceptTrade.X, layout.ConfirmAccept.X);
        Assert.True(layout.TradeRequestAccept.X < layout.TradeRequestDecline.X);
        Assert.Equal(layout.TradeRequestAccept.Y, layout.TradeRequestDecline.Y);
        Assert.True(layout.DisconnectLeave.X < layout.DisconnectReconnect.X);
        Assert.Equal(layout.DisconnectLeave.Y, layout.DisconnectReconnect.Y);
        Assert.Equal(4, layout.UserSlots.Count);
        Assert.Equal(4, layout.BotSlots.Count);
        Assert.True(layout.BotSlots[0].Y < layout.UserSlots[0].Y);
        Assert.True(layout.Server.X > 0 && layout.Server.X < 0.2);
        Assert.True(layout.Server.Y > 0.9);
        Assert.True(layout.LobbyMode.X > 0.3 && layout.LobbyMode.X < 0.55);
        Assert.True(layout.LobbyMode.Y > 0.5 && layout.LobbyMode.Y < 0.65);
        Assert.True(layout.LobbyMode.Y < layout.Server.Y);
        Assert.True(layout.JoinBanner.Y < 0.12);
        Assert.True(layout.JoinBanner.W > 0.1 && layout.JoinBanner.H > 0.02);
        Assert.True(layout.JoinBanner.X > 0.25 && layout.JoinBanner.X < 0.55);
        Assert.Equal(1280, layout.ClientSize.Width);
        Assert.Equal(720, layout.ClientSize.Height);
        Assert.True(layout.AcceptRegion.W > 0.05 && layout.AcceptRegion.H > 0.04);
        Assert.True(layout.RequestSidebar.X >= 0.75);
    }

    [Fact]
    public void Disagree_fixture_declares_iconOcrAgree_false()
    {
        var root = FixtureCatalog.FindFixturesRoot();
        var disagree = FixtureCatalog.SceneDirectories(root)
            .Select(FixtureCatalog.LoadExpectation)
            .Single(e => e.IconOcrAgree == false);
        Assert.Equal("trade-window", disagree.Scene);
        Assert.NotEqual(disagree.UserSlots[0].InGameName, disagree.UserSlots[0].OcrName);
    }
}
