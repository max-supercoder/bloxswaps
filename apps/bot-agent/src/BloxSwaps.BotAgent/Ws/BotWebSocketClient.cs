using System.Net.WebSockets;
using System.Text;

namespace BloxSwaps.BotAgent.Ws;

internal sealed class BotWebSocketClient : IAsyncDisposable
{
    public BotWebSocketClient(Uri url)
    {
        _url = url;
    }

    private readonly Uri _url;
    private ClientWebSocket _socket = new();
    private readonly SemaphoreSlim _sendLock = new(1, 1);

    public bool IsConnected => _socket.State == WebSocketState.Open;

    public async Task ConnectAsync(CancellationToken cancellationToken)
    {
        if (_socket.State is not WebSocketState.None and not WebSocketState.Closed and not WebSocketState.Aborted)
        {
            _socket.Dispose();
            _socket = new ClientWebSocket();
        }

        _socket.Options.KeepAliveInterval = TimeSpan.FromSeconds(10);
        await _socket.ConnectAsync(_url, cancellationToken);
    }

    public async Task SendAsync(string json, CancellationToken cancellationToken)
    {
        var bytes = Encoding.UTF8.GetBytes(json);
        await _sendLock.WaitAsync(cancellationToken);
        try
        {
            await _socket.SendAsync(bytes, WebSocketMessageType.Text, true, cancellationToken);
        }
        finally
        {
            _sendLock.Release();
        }
    }

    public async Task<string?> ReceiveAsync(CancellationToken cancellationToken)
    {
        var buffer = new byte[64 * 1024];
        using var ms = new MemoryStream();
        while (true)
        {
            var result = await _socket.ReceiveAsync(buffer, cancellationToken);
            if (result.MessageType == WebSocketMessageType.Close)
            {
                await _socket.CloseAsync(WebSocketCloseStatus.NormalClosure, "closed", cancellationToken);
                return null;
            }

            ms.Write(buffer, 0, result.Count);
            if (result.EndOfMessage)
                return Encoding.UTF8.GetString(ms.ToArray());
        }
    }

    public async ValueTask DisposeAsync()
    {
        if (_socket.State == WebSocketState.Open)
        {
            try
            {
                await _socket.CloseAsync(WebSocketCloseStatus.NormalClosure, "shutdown", CancellationToken.None);
            }
            catch
            {
                // already gone
            }
        }

        _socket.Dispose();
        _sendLock.Dispose();
    }
}
