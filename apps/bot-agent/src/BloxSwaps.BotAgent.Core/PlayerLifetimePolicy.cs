namespace BloxSwaps.BotAgent.Core;

/// <summary>
/// SPEC: if the agent process exits, Player MAY keep running, undriven.
/// Capture Failed and other host teardown must not Kill the Player.
/// </summary>
public static class PlayerLifetimePolicy
{
    public const bool ShouldTerminatePlayerOnAgentExit = false;
}
