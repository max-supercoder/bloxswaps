using BloxSwaps.BotAgent.Core;

namespace BloxSwaps.BotAgent;

internal static class Program
{
    private static async Task<int> Main(string[] args)
    {
        Console.WriteLine("BloxSwaps Windows vision agent — one process, one HWND, Nest /bot protocol.");
        Console.WriteLine("Not a lab success until a later session marks a bot WINDOWS and runs Nest + this agent.");

        var env = Environment.GetEnvironmentVariables()
            .Cast<System.Collections.DictionaryEntry>()
            .ToDictionary(e => (string)e.Key, e => e.Value as string, StringComparer.OrdinalIgnoreCase);

        AgentConfig config;
        try
        {
            config = AgentConfig.FromEnvironment(env);
            if (args.Contains("--skip-launch", StringComparer.OrdinalIgnoreCase))
            {
                config = new AgentConfig
                {
                    Bootstrap = config.Bootstrap,
                    BootstrapUrl = config.BootstrapUrl,
                    SandboxRoot = config.SandboxRoot,
                    DebugFramesDir = config.DebugFramesDir,
                    UiLayoutPath = config.UiLayoutPath,
                    CatalogPath = config.CatalogPath,
                    SkipLaunch = true,
                    AttachExisting = config.AttachExisting,
                };
            }
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine(ex.Message);
            return 2;
        }

        using var cts = new CancellationTokenSource();
        Console.CancelKeyPress += (_, e) =>
        {
            e.Cancel = true;
            cts.Cancel();
        };

        await using var host = new AgentHost(config);
        try
        {
            await host.RunAsync(cts.Token);
            return 0;
        }
        catch (OperationCanceledException)
        {
            return 0;
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine(ex);
            return 1;
        }
    }
}
