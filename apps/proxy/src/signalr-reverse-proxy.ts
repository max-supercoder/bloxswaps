import { constants as cryptoConstants } from "node:crypto";
import type http from "node:http";
import type { Duplex } from "node:stream";
import { WebSocket, WebSocketServer } from "ws";

const SIGNALR_UPSTREAM_URL = "wss://realtime-signalr.roblox.com/userhub";
const SIGNALR_PROXY_PATH = "/realtime-signalr";

// Cipher list shuffled per-connection to vary the TLS fingerprint and avoid WS blocking.
// Lives here (not on the client) — with reverse-proxy mode we're the ones initiating
// the outbound TLS handshake to Roblox, so this is where the fingerprint matters.
const TLS_CIPHERS = [
  "ECDHE-ECDSA-AES256-GCM-SHA384",
  "ECDHE-RSA-AES256-GCM-SHA384",
  "ECDHE-ECDSA-CHACHA20-POLY1305",
  "ECDHE-RSA-CHACHA20-POLY1305",
  "ECDHE-ECDSA-AES128-GCM-SHA256",
  "ECDHE-RSA-AES128-GCM-SHA256",
];

function shuffledCiphers(): string {
  const c = [...TLS_CIPHERS];
  for (let i = c.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [c[i], c[j]] = [c[j], c[i]];
  }
  return c.join(":");
}

function rejectSocket(socket: Duplex, code: number, msg: string): void {
  socket.write(`HTTP/1.1 ${code} ${msg}\r\n\r\n`);
  socket.destroy();
}

/**
 * Reverse-proxies WS upgrade requests on `/realtime-signalr` to Roblox's SignalR
 * userhub. This is the ALB-friendly path — ALB supports HTTP-Upgrade WebSockets
 * but not HTTP CONNECT, so the bot can't use us as a forward HTTPS proxy for WS.
 * Bot sends `proxykey` for auth and the `.ROBLOSECURITY` cookie; we copy that
 * cookie onto the upstream connection.
 */
export function attachSignalrReverseProxy(server: http.Server): void {
  // noServer mode — share the upgrade event with any other upgrade listener.
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (req, socket, head) => {
    if (!req.url) return;
    const queryStart = req.url.indexOf("?");
    const pathname = queryStart < 0 ? req.url : req.url.slice(0, queryStart);
    if (pathname !== SIGNALR_PROXY_PATH) return;
    const search = queryStart < 0 ? "" : req.url.slice(queryStart);

    const key = process.env.PROXY_KEY;
    const proxyKey = req.headers.proxykey as string | undefined;
    if (key && proxyKey !== key) {
      rejectSocket(socket, 407, "Proxy Authentication Required");
      return;
    }

    const cookie = req.headers.cookie;
    if (!cookie || !cookie.includes(".ROBLOSECURITY=")) {
      rejectSocket(socket, 400, "Bad Request");
      return;
    }

    console.log(`[signalr-rp] upgrading ${req.url}`);

    // Forward any query string the client appended (e.g. SignalR's `?id=...`).
    const upstreamUrl = `${SIGNALR_UPSTREAM_URL}${search}`;
    const upstream = new WebSocket(upstreamUrl, {
      headers: { Cookie: cookie },
      ciphers: shuffledCiphers(),
      ecdhCurve: "auto",
      secureOptions:
        cryptoConstants.SSL_OP_NO_TLSv1 | cryptoConstants.SSL_OP_NO_TLSv1_1,
    });

    let upstreamOpened = false;

    upstream.once("open", () => {
      upstreamOpened = true;
      wss.handleUpgrade(req, socket, head, (client) => {
        const close = () => {
          if (upstream.readyState === WebSocket.OPEN) upstream.close();
          if (client.readyState === WebSocket.OPEN) client.close();
        };

        client.on("message", (data, isBinary) => {
          if (upstream.readyState === WebSocket.OPEN)
            upstream.send(data, { binary: isBinary });
        });
        upstream.on("message", (data, isBinary) => {
          if (client.readyState === WebSocket.OPEN)
            client.send(data, { binary: isBinary });
        });

        client.on("close", close);
        upstream.on("close", close);
        client.on("error", (err) => {
          console.error(`[signalr-rp] client error: ${err.message}`);
          close();
        });
        upstream.on("error", (err) => {
          console.error(`[signalr-rp] upstream error: ${err.message}`);
          close();
        });
      });
    });

    // Pre-handshake upstream failure — handshake succeeded ones go through the
    // post-handshake `upstream.on("error")` above.
    upstream.once("error", (err) => {
      if (upstreamOpened) return;
      console.error(`[signalr-rp] upstream connect failed: ${err.message}`);
      rejectSocket(socket, 502, "Bad Gateway");
    });
  });
}
