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
  SIGNALR_HOST,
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
  proxyUrl: string;
  proxyKey: string;
  cookie: string;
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
 * SignalR-backed friend-request listener. The connection starts on construction —
 * attach `.on(...)` handlers synchronously right after `new` so no early event is missed.
 */
export class FriendRequestListener {
  private readonly emitter = new EventEmitter();
  private readonly connection: HubConnection;

  constructor(config: FriendRequestListenerConfig) {
    // Default no-op so an early "error" (connection starts async below, before the
    // caller attaches a handler) can't throw as an unhandled EventEmitter error.
    this.emitter.on("error", () => {});

    // The bloxswaps proxy handles the WebSocket upgrade and tunnels through Webshare.
    const proxyAgent = new HttpsProxyAgent(config.proxyUrl, {
      headers: { proxykey: config.proxyKey, hostname: SIGNALR_HOST },
    });

    // signalr constructs the socket as `new WebSocket(url, protocols, options)`;
    // wrap `ws` to bake in the proxy agent + a TLS fingerprint shuffled per
    // connection (incl. reconnects — dodges WS-level blocking) while still
    // forwarding signalr's own options (cookie headers).
    class ProxiedWebSocket extends WebSocket {
      constructor(url: string, protocols?: string | string[], options = {}) {
        super(url, protocols, {
          ...options,
          agent: proxyAgent,
          ciphers: shuffledCiphers(),
          ecdhCurve: "auto",
          secureOptions:
            cryptoConstants.SSL_OP_NO_TLSv1 | cryptoConstants.SSL_OP_NO_TLSv1_1,
        });
      }
    }

    this.connection = new HubConnectionBuilder()
      .withUrl(SIGNALR_HUB_URL, {
        transport: HttpTransportType.WebSockets,
        skipNegotiation: true,
        headers: { Cookie: `.ROBLOSECURITY=${config.cookie};` },
        WebSocket: ProxiedWebSocket,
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
