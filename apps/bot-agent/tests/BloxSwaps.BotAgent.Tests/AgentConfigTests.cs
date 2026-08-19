using System.Text.Json;
using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core;

namespace BloxSwaps.BotAgent.Tests;

public class AgentConfigTests
{
    [Fact]
    public void Defaults_point_at_Nest_port_3000_and_per_bot_bootstrap()
    {
        var config = AgentConfig.FromEnvironment(new Dictionary<string, string?>
        {
            ["BOT_ID"] = "123456789",
            ["BOT_AUTH_TOKEN"] = "tok",
        });

        Assert.Equal("ws://127.0.0.1:3000/bot", config.Bootstrap.WsUrl);
        Assert.Equal(
            "http://127.0.0.1:3000/internal/bots/123456789/bootstrap",
            config.BootstrapUrl);
        Assert.Equal(
            "http://127.0.0.1:3000/internal/bots/123456789/bootstrap",
            AgentConfig.DefaultBootstrapUrl("123456789"));
    }

    [Fact]
    public void BOT_BOOTSTRAP_URL_overrides_the_Nest_path()
    {
        var config = AgentConfig.FromEnvironment(new Dictionary<string, string?>
        {
            ["BOT_ID"] = "123456789",
            ["BOT_AUTH_TOKEN"] = "tok",
            ["BOT_BOOTSTRAP_URL"] = "http://127.0.0.1:3999/stub",
        });

        Assert.Equal("http://127.0.0.1:3999/stub", config.BootstrapUrl);
    }

    [Fact]
    public void WithBootstrap_uses_Nest_wsUrl_when_present()
    {
        var config = AgentConfig.FromEnvironment(new Dictionary<string, string?>
        {
            ["BOT_ID"] = "123456789",
            ["BOT_AUTH_TOKEN"] = "env-tok",
            ["BOT_WS_URL"] = "ws://127.0.0.1:3000/bot",
            ["ROBLOX_COOKIE"] = "env-cookie",
        });

        var overlay = new BootstrapPayload
        {
            BotId = "123456789",
            Cookie = "db-cookie",
            PlaceId = "142823291",
            LinkCode = "vip-code",
            WsUrl = "ws://localhost:3000/bot",
            AuthToken = "nest-tok",
        };

        var merged = config.WithBootstrap(overlay);
        Assert.Equal("ws://localhost:3000/bot", merged.Bootstrap.WsUrl);
        Assert.Equal("db-cookie", merged.Bootstrap.Cookie);
        Assert.Equal("142823291", merged.Bootstrap.PlaceId);
        Assert.Equal("vip-code", merged.Bootstrap.LinkCode);
        Assert.Equal("nest-tok", merged.Bootstrap.AuthToken);
    }

    [Fact]
    public void Parses_Nest_bootstrap_JSON_without_catalog()
    {
        const string json = """
            {
              "botId": "123456789",
              "cookie": "db-cookie",
              "placeId": "142823291",
              "linkCode": "vip-code",
              "wsUrl": "ws://localhost:3000/bot",
              "authToken": "nest-tok"
            }
            """;

        var payload = JsonSerializer.Deserialize<BootstrapPayload>(json, AgentJson.Options);
        Assert.NotNull(payload);
        Assert.Equal("123456789", payload.BotId);
        Assert.Equal("db-cookie", payload.Cookie);
        Assert.Equal("142823291", payload.PlaceId);
        Assert.Equal("vip-code", payload.LinkCode);
        Assert.Equal("ws://localhost:3000/bot", payload.WsUrl);
        Assert.Equal("nest-tok", payload.AuthToken);
    }
}
