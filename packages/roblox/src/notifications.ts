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

// signalr@8 reads options.WebSocket at runtime; its types omit it.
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
  // { url, key }: bloxswaps reverse-proxy; { url }: CONNECT tunnel; undefined: direct.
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

/** Connection starts on construction — attach `.on(...)` handlers synchronously. */
export class FriendRequestListener {
  private readonly emitter = new EventEmitter();
  private readonly connection: HubConnection;

  constructor(config: FriendRequestListenerConfig) {
    // No-op default so an early error before the caller attaches doesn't throw.
    this.emitter.on("error", () => {});

    let hubUrl: string;
    const extraHeaders: Record<string, string> = {};
    // Narrower than typeof WebSocket so ShuffledTlsWebSocket fits.
    type SignalrWebSocketCtor = new (
      url: string,
      protocols?: string | string[],
      options?: object,
    ) => WebSocket;
    let webSocketCtor: SignalrWebSocketCtor = WebSocket;

    if (config.proxy?.key) {
      // signalr expects http(s) for WS — it does the upgrade itself.
      hubUrl = `${new URL(config.proxy.url).origin}/realtime-signalr`;
      extraHeaders.proxykey = config.proxy.key;
    } else {
      // TLS handshake hits Roblox here, so cipher shuffle lives here too.
      hubUrl = SIGNALR_HUB_URL;
      const proxyAgent = config.proxy
        ? new HttpsProxyAgent(config.proxy.url)
        : undefined;
      // Wrap ws to bake in per-connection TLS shuffle + optional proxy agent.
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
