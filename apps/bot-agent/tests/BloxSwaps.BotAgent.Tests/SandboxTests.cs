using BloxSwaps.BotAgent.Core;
using BloxSwaps.BotAgent.Core.Sandbox;

namespace BloxSwaps.BotAgent.Tests;

public class SandboxTests
{
    [Fact]
    public void Sandbox_does_not_use_the_human_Roblox_AppData()
    {
        var layout = new SandboxLayout(Path.Combine(Path.GetTempPath(), "bloxswaps-agent-test", "bot-1"));
        Assert.True(layout.IsolatesFromHumanInstall());
        Assert.DoesNotContain(
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Roblox"),
            layout.RobloxRoot,
            StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void Launch_uri_uses_roblox_player_auth_ticket_protocol()
    {
        var uri = RobloxLaunchUri.Build("142823291", "abcLink", "TICKET");
        Assert.StartsWith("roblox-player:1+launchmode:play+gameinfo:TICKET+launchtime:", uri);
        Assert.Contains("+placelauncherurl:", uri);
        var decoded = Uri.UnescapeDataString(uri);
        Assert.Contains("placeId=142823291", decoded);
        Assert.Contains("linkCode=abcLink", decoded);
        Assert.DoesNotContain("roblox://experiences/start", uri);
    }

    [Fact]
    public void Launch_uri_requires_ticket()
    {
        Assert.Throws<ArgumentException>(() => RobloxLaunchUri.Build("142823291", "abcLink", ""));
    }

    [Fact]
    public void AgentConfig_reads_stub_env()
    {
        var config = AgentConfig.FromEnvironment(new Dictionary<string, string?>
        {
            ["BOT_ID"] = "99",
            ["BOT_AUTH_TOKEN"] = "tok",
            ["BOT_WS_URL"] = "ws://127.0.0.1:3000/bot",
            ["BOT_SKIP_LAUNCH"] = "true",
        });
        config.ValidateForConnect();
        config.ValidateForLaunch();
        Assert.Equal("99", config.Bootstrap.BotId);
        Assert.True(config.SkipLaunch);
        Assert.False(config.AttachExisting);
    }

    [Fact]
    public void AgentConfig_reads_attach_existing()
    {
        var config = AgentConfig.FromEnvironment(new Dictionary<string, string?>
        {
            ["BOT_ID"] = "99",
            ["BOT_AUTH_TOKEN"] = "tok",
            ["BOT_ATTACH_EXISTING"] = "true",
        });
        config.ValidateForConnect();
        Assert.True(config.AttachExisting);
        Assert.False(config.SkipLaunch);
    }

    [Fact]
    public void Auth_ticket_url_follows_bootstrap_url()
    {
        var config = AgentConfig.FromEnvironment(new Dictionary<string, string?>
        {
            ["BOT_ID"] = "7774949383",
            ["BOT_AUTH_TOKEN"] = "tok",
        });
        Assert.Equal(
            "http://127.0.0.1:3000/internal/bots/7774949383/auth-ticket",
            config.AuthTicketUrl);
    }
}
