import { constants as cryptoConstants } from "node:crypto";
import { EventEmitter } from "node:events";
import {
  HttpTransportType,
  type HubConnection,
  HubConnectionBuilder,
  LogLevel,
} from "@microsoft/signalr";
import { HttpsProxyAgent } from "https-proxy-agent";
import { WebSocket } from "ws";
import {
  FRIENDSHIP_NOTIFICATION_NAME,
  FRIENDSHIP_NOTIFICATION_TYPE,
  SIGNALR_HUB_URL,
  TLS_CIPHERS,
} from "./constants";
import type { FriendRequestEvents } from "./types";

// signalr@8 reads `options.WebSocket` as the socket constructor at runtime, but
// its shipped types omit the property — declare the real contract here.
declare module "@microsoft/signalr" {
  interface IHttpConnectionOptions {
    WebSocket?: new (
      url: string,
      protocols?: string | string[],
      options?: object,
    ) => WebSocket;
  }
}

interface FriendRequestListenerConfig {
  cookie: string;
  // Optional proxy. Two modes, discriminated by the `key` field:
  //   • `{ url, key }`  — reverse-proxy mode (bloxswaps). Connect WSS directly to
  //     `<url>/realtime-signalr` with a `proxykey` header; the proxy upgrades and
  //     pipes to Roblox. Works through an ALB (no CONNECT method involved).
  //   • `{ url }`       — HTTP-CONNECT tunnel (e.g. ZenRows residential). Bot
  //     opens the WS straight to Roblox via this proxy's CONNECT.
  //   • undefined       — direct connection to Roblox.
  proxy?: { url: string; key?: string };
}

interface FriendshipNotification {
  Type: string;
  EventArgs: { UserId1: number };
}

// Fisher–Yates on a copy — never mutate the shared TLS_CIPHERS array.
function shuffledCiphers(): string {
  const ciphers = [...TLS_CIPHERS];
  for (let i = ciphers.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ciphers[i], ciphers[j]] = [ciphers[j], ciphers[i]];
  }
  return ciphers.join(":");
}

/**
 * SignalR-backed friend-request listener. Defaults to a direct connection to
 * Roblox's realtime hub; can also tunnel through an HTTP proxy via CONNECT (e.g.
 * ZenRows residential) or, when given a bloxswaps proxy key, ride that proxy's
 * `/realtime-signalr` reverse-proxy path through the ALB.
 *
 * The connection starts on construction — attach `.on(...)` handlers synchronously
 * right after `new` so no early event is missed.
 */
export class FriendRequestListener {
  private readonly emitter = new EventEmitter();
  private readonly connection: HubConnection;

  constructor(config: FriendRequestListenerConfig) {
    // Default no-op so an early "error" (connection starts async below, before the
    // caller attaches a handler) can't throw as an unhandled EventEmitter error.
    this.emitter.on("error", () => {});

    let hubUrl: string;
    const extraHeaders: Record<string, string> = {};
    // Matches the signalr augmentation above — narrower than `typeof WebSocket`,
    // which would reject the inner `ShuffledTlsWebSocket` (its `url: string` is
    // stricter than ws's `string | URL | null`).
    type SignalrWebSocketCtor = new (
      url: string,
      protocols?: string | string[],
      options?: object,
    ) => WebSocket;
    let webSocketCtor: SignalrWebSocketCtor = WebSocket;

    if (config.proxy?.key) {
      // Reverse-proxy mode: connect WSS to our proxy's /realtime-signalr — the
      // proxy opens the upstream WS to Roblox and handles TLS-fingerprint
      // shuffling on that hop. No CONNECT method, so the ALB lets us through.
      const proxyUrl = new URL(config.proxy.url);
      const wsScheme = proxyUrl.protocol === "https:" ? "wss:" : "ws:";
      hubUrl = `${wsScheme}//${proxyUrl.host}/realtime-signalr`;
      extraHeaders.proxykey = config.proxy.key;
    } else {
      // Direct or HTTP-CONNECT-tunnel mode. We do the TLS+WS handshake straight
      // to Roblox, so the cipher shuffle has to live here.
      hubUrl = SIGNALR_HUB_URL;
      const proxyAgent = config.proxy
        ? new HttpsProxyAgent(config.proxy.url)
        : undefined;
      // signalr constructs the socket as `new WebSocket(url, protocols, options)`;
      // wrap `ws` to bake in a TLS fingerprint shuffled per connection (incl.
      // reconnects — dodges WS-level blocking) and (optionally) tunnel through
      // an HTTP proxy, while still forwarding signalr's own options.
      class ShuffledTlsWebSocket extends WebSocket {
        constructor(url: string, protocols?: string | string[], options = {}) {
          super(url, protocols, {
            ...options,
            ...(proxyAgent && { agent: proxyAgent }),
            ciphers: shuffledCiphers(),
            ecdhCurve: "auto",
            secureOptions:
              cryptoConstants.SSL_OP_NO_TLSv1 |
              cryptoConstants.SSL_OP_NO_TLSv1_1,
          });
        }
      }
      webSocketCtor = ShuffledTlsWebSocket;
    }

    this.connection = new HubConnectionBuilder()
      .withUrl(hubUrl, {
        transport: HttpTransportType.WebSockets,
        skipNegotiation: true,
        headers: {
          Cookie: `.ROBLOSECURITY=${config.cookie};`,
          ...extraHeaders,
        },
        WebSocket: webSocketCtor,
      })
      .configureLogging(LogLevel.Critical)
      .withAutomaticReconnect()
      .build();

    this.connection.on("notification", (name: string, message: string) => {
      let parsed: FriendshipNotification;
      try {
        parsed = JSON.parse(message);
      } catch (err) {
        this.emitter.emit(
          "error",
          new Error(
            `Failed to parse notification message: ${(err as Error).message}`,
          ),
        );
        return;
      }
      if (
        name === FRIENDSHIP_NOTIFICATION_NAME &&
        parsed.Type === FRIENDSHIP_NOTIFICATION_TYPE &&
        typeof parsed.EventArgs?.UserId1 === "number"
      ) {
        this.emitter.emit("friendRequest", parsed.EventArgs.UserId1);
      }
    });

    this.connection.onclose((err) => {
      this.emitter.emit("closed");
      if (err) this.emitter.emit("error", err);
    });

    this.connection
      .start()
      .then(() => this.emitter.emit("connect"))
      .catch((err: Error) =>
        this.emitter.emit(
          "error",
          new Error(`Failed to start connection: ${err.message}`),
        ),
      );
  }

  on<E extends keyof FriendRequestEvents>(
    event: E,
    listener: FriendRequestEvents[E],
  ): this {
    this.emitter.on(event, listener);
    return this;
  }

  close(): void {
    void this.connection.stop();
  }
}
