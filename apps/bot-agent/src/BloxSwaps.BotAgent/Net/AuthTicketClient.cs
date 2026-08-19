using System.Net;
using System.Net.Http.Json;
using System.Net.Sockets;
using System.Text;
using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core;

namespace BloxSwaps.BotAgent.Net;

/// <summary>
/// One-time Player ticket. Prefer minting from this process (same Windscribe exit as the Player).
/// Nest is a fallback when this host's ISP resets TLS to Roblox. Do not log cookie or ticket.
/// </summary>
internal static class AuthTicketClient
{
    private static readonly Uri TicketUrl = new("https://auth.roblox.com/v1/authentication-ticket");

    private sealed class TicketPayload
    {
        public string Ticket { get; set; } = "";
    }

    public static async Task<string> FetchAsync(AgentConfig config, CancellationToken cancellationToken)
    {
        try
        {
            Console.WriteLine("[launch] minting auth ticket from this process (needs same VPN as Roblox Player).");
            return await FetchDirectAsync(config.Bootstrap.Cookie, config.RobloxProxy, cancellationToken);
        }
        catch (Exception ex) when (IsRobloxUnreachable(ex))
        {
            Console.WriteLine(
                "[launch] auth.roblox.com TLS reset from this process. Put BloxSwaps.BotAgent.exe and dotnet.exe on the same Windscribe split-tunnel list as Roblox Player, or set BOT_ROBLOX_PROXY. Falling back to Nest (different IP; join may fail).");
            Console.WriteLine("[launch] " + ex.GetType().Name + ": " + ex.Message);
            return await FetchFromNestAsync(config.AuthTicketUrl, config.Bootstrap.AuthToken, cancellationToken);
        }
    }

    public static async Task<string> FetchDirectAsync(
        string cookie,
        string? proxyUrl,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(cookie))
            throw new InvalidOperationException("Cookie is empty.");

        using var handler = new HttpClientHandler
        {
            UseCookies = false,
            AutomaticDecompression = DecompressionMethods.All,
        };
        if (!string.IsNullOrWhiteSpace(proxyUrl))
        {
            handler.UseProxy = true;
            handler.Proxy = new WebProxy(proxyUrl);
        }

        using var client = new HttpClient(handler) { Timeout = TimeSpan.FromSeconds(20) };
        ApplyRobloxHeaders(client, cookie);

        using (var csrfRequest = JsonPost())
        using (var csrfResponse = await client.SendAsync(csrfRequest, cancellationToken))
        {
            if (!TryHeader(csrfResponse, "x-csrf-token", out var csrf) || string.IsNullOrWhiteSpace(csrf))
                throw new InvalidOperationException(
                    "Roblox auth ticket CSRF header missing (HTTP " + (int)csrfResponse.StatusCode + ").");

            client.DefaultRequestHeaders.Remove("X-CSRF-TOKEN");
            client.DefaultRequestHeaders.TryAddWithoutValidation("X-CSRF-TOKEN", csrf);
        }

        using var ticketRequest = JsonPost();
        using var ticketResponse = await client.SendAsync(ticketRequest, cancellationToken);
        if (!TryHeader(ticketResponse, "rbx-authentication-ticket", out var ticket) || string.IsNullOrWhiteSpace(ticket))
            throw new InvalidOperationException(
                "Roblox auth ticket header missing (HTTP " + (int)ticketResponse.StatusCode + ").");

        return ticket;
    }

    public static async Task<string> FetchFromNestAsync(
        string url,
        string authToken,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(url))
            throw new InvalidOperationException("Auth ticket URL is empty.");
        if (string.IsNullOrWhiteSpace(authToken))
            throw new InvalidOperationException("BOT_AUTH_TOKEN is required to mint an auth ticket.");

        using var client = new HttpClient { Timeout = TimeSpan.FromSeconds(30) };
        using var request = new HttpRequestMessage(HttpMethod.Post, url);
        request.Headers.TryAddWithoutValidation("Authorization", "Bearer " + authToken);
        using var response = await client.SendAsync(request, cancellationToken);
        if (!response.IsSuccessStatusCode)
            throw new InvalidOperationException(
                "Nest auth-ticket returned HTTP " + (int)response.StatusCode + ".");

        var payload = await response.Content.ReadFromJsonAsync<TicketPayload>(AgentJson.Options, cancellationToken);
        if (payload is null || string.IsNullOrWhiteSpace(payload.Ticket))
            throw new InvalidOperationException("Nest auth-ticket JSON did not include a ticket.");

        return payload.Ticket;
    }

    private static void ApplyRobloxHeaders(HttpClient client, string cookie)
    {
        client.DefaultRequestHeaders.TryAddWithoutValidation("Cookie", ".ROBLOSECURITY=" + cookie);
        client.DefaultRequestHeaders.TryAddWithoutValidation("Referer", "https://www.roblox.com/");
        client.DefaultRequestHeaders.TryAddWithoutValidation("Origin", "https://www.roblox.com");
        client.DefaultRequestHeaders.TryAddWithoutValidation("User-Agent", "Roblox/WinInet");
        client.DefaultRequestHeaders.TryAddWithoutValidation("rbxauthenticationnegotiation", "1");
    }

    private static HttpRequestMessage JsonPost()
    {
        return new HttpRequestMessage(HttpMethod.Post, TicketUrl)
        {
            Content = new StringContent("{}", Encoding.UTF8, "application/json"),
        };
    }

    private static bool TryHeader(HttpResponseMessage response, string name, out string value)
    {
        if (response.Headers.TryGetValues(name, out var values))
        {
            value = values.FirstOrDefault() ?? "";
            return true;
        }

        value = "";
        return false;
    }

    private static bool IsRobloxUnreachable(Exception ex)
    {
        for (var current = ex; current is not null; current = current.InnerException)
        {
            if (current is HttpRequestException or IOException or SocketException)
                return true;
            if (current.Message.Contains("forcibly closed", StringComparison.OrdinalIgnoreCase)
                || current.Message.Contains("Connection was reset", StringComparison.OrdinalIgnoreCase)
                || current.Message.Contains("SSL connection could not be established", StringComparison.OrdinalIgnoreCase))
                return true;
        }

        return false;
    }
}
