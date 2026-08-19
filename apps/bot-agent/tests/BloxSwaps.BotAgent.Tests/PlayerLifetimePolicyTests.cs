using BloxSwaps.BotAgent.Core;

namespace BloxSwaps.BotAgent.Tests;

public class PlayerLifetimePolicyTests
{
    [Fact]
    public void Agent_exit_does_not_terminate_the_Player_process()
    {
        Assert.False(PlayerLifetimePolicy.ShouldTerminatePlayerOnAgentExit);
    }
}
