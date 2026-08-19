using System.Net.Http.Json;
using System.Text.Json;
using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core;

namespace BloxSwaps.BotAgent.Net;

/// <summary>
/// GET /internal/bots/:botId/bootstrap. Unreachable Nest (or non-2xx) leaves env stubs in place.
/// </summary>
internal static class BootstrapClient
{
    public static async Task<BootstrapPayload?> TryFetchAsync(AgentConfig config, CancellationToken cancellationToken)
    {
        var url = config.BootstrapUrl;
        if (string.IsNullOrWhiteSpace(url))
            url = AgentConfig.DefaultBootstrapUrl(config.Bootstrap.BotId);
        try
        {
            using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(5) };
            using var request = new HttpRequestMessage(HttpMethod.Get, url);
            request.Headers.TryAddWithoutValidation("Authorization", "Bearer " + config.Bootstrap.AuthToken);
            using var response = await http.SendAsync(request, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                Console.WriteLine($"[bootstrap] {url} returned {(int)response.StatusCode}; using env stubs.");
                return null;
            }

            var payload = await response.Content.ReadFromJsonAsync<BootstrapPayload>(AgentJson.Options, cancellationToken);
            return payload;
        }
        catch (Exception ex)
        {
            Console.WriteLine("[bootstrap] not available (" + ex.Message + "); using env stubs. See README.");
            return null;
        }
    }
}

internal sealed class RobloxUserIdResolver : IUserIdResolver
{
    private static readonly Uri UsersApi = new("https://users.roblox.com/v1/usernames/users");

    public async Task<string?> ResolveUserIdAsync(string username, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(username))
            return null;
        try
        {
            using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(8) };
            using var response = await http.PostAsJsonAsync(
                UsersApi,
                new { usernames = new[] { username }, excludeBannedUsers = false },
                cancellationToken);
            if (!response.IsSuccessStatusCode)
                return null;
            using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync(cancellationToken));
            if (!doc.RootElement.TryGetProperty("data", out var data) || data.GetArrayLength() == 0)
                return null;
            var id = data[0].GetProperty("id").GetInt64();
            return id.ToString();
        }
        catch
        {
            return null;
        }
    }
}
