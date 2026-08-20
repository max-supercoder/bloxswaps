import { WS_HEARTBEAT_INTERVAL, WS_MAX_MISSED_PONGS } from "@bloxswaps/common";
import type { Bot } from "@bloxswaps/database";
import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import { WebSocket, WebSocketServer } from "ws";
import type { BotWebSocket } from "../../common/types/connection.types";
import { sendDiscordNotification } from "../../common/utils/discord-notification";
import { MAX_WS_PAYLOAD_BYTES } from "../../constants/bot.constants";
import { TRADE_INTEGRITY_WEBHOOK } from "../../constants/webhook.constants";
import { BotService } from "../bot/bot.service";
import { BotCommunicationManagerService } from "./bot-communication-manager.service";
import { BotStatePublisherService } from "./bot-state-publisher.service";
import { EventManagerService } from "./event-manager.service";
import { GameSessionManagerService } from "./game-session-manager.service";
import type { EventType, WebSocketMessage } from "./schemas";
import { buildTradeHistoryMeta } from "./utils/trade-logging";
import {
  formatValidationError,
  validateMessageUnion,
} from "./utils/websocket-validation";
import { WebSocketManagerService } from "./websocket-manager.service";

/**
 * WebSocket Gateway for bot communication
 * Handles WebSocket connections, authentication, and message routing
 */
@Injectable()
export class WebSocketGateway implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WebSocketGateway.name);
  private wss!: WebSocketServer;
  private cleanupInterval!: NodeJS.Timeout;
  private heartbeatInterval!: NodeJS.Timeout;

  constructor(
    private readonly httpAdapterHost: HttpAdapterHost,
    private readonly wsManager: WebSocketManagerService,
    private readonly eventManager: EventManagerService,
    private readonly botCommunicationManager: BotCommunicationManagerService,
    private readonly gameSessionManager: GameSessionManagerService,
    private readonly botService: BotService,
    private readonly botStatePublisher: BotStatePublisherService,
  ) {}

  onModuleInit(): void {
    const server = this.httpAdapterHost.httpAdapter.getHttpServer();

    this.wss = new WebSocketServer({
      server,
      path: "/bot",
      perMessageDeflate: false,
      maxPayload: MAX_WS_PAYLOAD_BYTES,
    });

    this.initializeConnections();
    this.setupPeriodicCleanup();
    this.setupHeartbeat();

    this.logger.log("WebSocket server initialized on /bot path");
  }

  onModuleDestroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }
    if (this.wss) {
      this.wss.close();
      this.logger.log("WebSocket server closed");
    }
  }

  private initializeConnections(): void {
    this.wss.on("connection", (ws: BotWebSocket) => {
      ws.missedPongs = 0;
      ws.on("pong", () => {
        ws.missedPongs = 0;
        ws.lastPongAt = Date.now();
      });
      ws.on("error", (error: Error) =>
        this.logger.error(
          `WebSocket error for bot ${ws.id ?? "unidentified"}:`,
          error,
        ),
      );
      this.setupMessageHandling(ws);
    });
  }

  private setupHeartbeat(): void {
    this.heartbeatInterval = setInterval(() => {
      for (const client of this.wss.clients) {
        const ws = client as BotWebSocket;
        if (ws.readyState !== WebSocket.OPEN) continue;
        // Terminate only after several consecutive misses. A single slow pong — a busy or WAN-latent
        // emulator — used to cull a live bot every 15s, mass-dropping a whole host's bots whenever it
        // hitched. A pong resets the counter, so only a genuinely silent socket is reaped (~45s).
        ws.missedPongs += 1;
        if (ws.missedPongs >= WS_MAX_MISSED_PONGS) {
          ws.terminate();
          continue;
        }
        ws.ping();
      }
    }, WS_HEARTBEAT_INTERVAL);
  }

  private setupPeriodicCleanup(): void {
    // Clean up expired operations every 30 seconds
    this.cleanupInterval = setInterval(() => {
      try {
        // First, so the ops read model's TTL is refreshed even if the cleanup below throws.
        this.botStatePublisher.publishAll();

        this.botCommunicationManager.cleanupExpiredOperations();

        const pendingCount =
          this.botCommunicationManager.getPendingOperationsCount();
        // Only log if there are many pending operations or in development
        if (
          pendingCount > 20 ||
          (process.env.NODE_ENV === "development" && pendingCount > 5)
        ) {
          this.logger.log(`${pendingCount} pending operations remaining`);
        }
      } catch (error) {
        this.logger.error("Error during periodic cleanup:", error);
      }
    }, 30000); // 30 seconds
  }

  private handleCriticalValidationFailure(
    botId: Bot["id"],
    authenticatedBotId: Bot["id"] | undefined,
    messageType: string,
    error: string,
    rawMessage: Record<string, unknown>,
    validationDetails?: string,
  ): void {
    this.logger.error(
      `Critical trade validation failure for bot ${botId}: ${messageType} - ${error}`,
    );

    const tradeState = this.gameSessionManager.getBotState(botId)?.currentTrade;
    const truncatedValidationDetails =
      validationDetails && validationDetails.length > 700
        ? `${validationDetails.slice(0, 697)}...`
        : validationDetails;

    const messageBotTradeId = rawMessage.botTradeId as number | undefined;
    const isCurrentTrade =
      tradeState &&
      messageBotTradeId != null &&
      messageBotTradeId === tradeState.tradeId;

    if (isCurrentTrade) {
      this.gameSessionManager
        .declineTrade(botId)
        .catch((err) =>
          this.logger.error(
            `Failed to decline trade for bot ${botId} after validation failure`,
            err,
          ),
        );
      this.gameSessionManager.clearBotTrade(botId, tradeState.tradeId);
    } else if (
      messageType === "trade_accept_requested" &&
      messageBotTradeId == null &&
      typeof rawMessage.userId === "string"
    ) {
      // botTradeId missing but userId present — orphan accept. Ask Lua to
      // decline that specific user so the window closes even if Lua's own
      // closeOrphanTrade() didn't fire (e.g. very fast accept before timeout).
      // botId here is from the unvalidated frame, and decline_trade is BOT-scoped, so only act on a
      // socket authenticated as this bot and when its open window is this user's — else skip.
      const rawUserId = rawMessage.userId;
      const authed = authenticatedBotId === botId;
      if (authed && (!tradeState || tradeState.robloxUserId === rawUserId)) {
        this.gameSessionManager
          .declineTrade(botId, rawUserId)
          .catch((err) =>
            this.logger.error(
              `Failed to decline orphan trade for bot ${botId} userId ${rawUserId}`,
              err,
            ),
          );
      }
    }

    const lines = [
      `**Zod Validation Failure — Trade Rejected**`,
      `- **Event:** ${messageType}`,
      `- **Bot ID:** ${botId}`,
    ];
    if (tradeState) {
      lines.push(
        `- **User:** ${tradeState.robloxUsername} (${tradeState.robloxUserId})`,
      );
      lines.push(`- **Bot Trade ID:** ${tradeState.tradeId}`);
    }
    if (rawMessage.botTradeId != null)
      lines.push(`- **Msg botTradeId:** ${rawMessage.botTradeId}`);
    if (rawMessage.userId) lines.push(`- **Msg userId:** ${rawMessage.userId}`);
    if (rawMessage.username)
      lines.push(`- **Msg username:** ${rawMessage.username}`);
    lines.push(`- **Error:** ${error}`);
    if (truncatedValidationDetails)
      lines.push(`- **Details:** ${truncatedValidationDetails}`);
    lines.push(
      `\`\`\`\n${this.gameSessionManager.formatTradeHistory(botId)}\n\`\`\``,
    );

    sendDiscordNotification(lines.join("\n"), TRADE_INTEGRITY_WEBHOOK);
  }

  private setupMessageHandling(ws: BotWebSocket): void {
    ws.on("message", async (rawData: Buffer) => {
      try {
        let message: WebSocketMessage;
        try {
          // Parse the message
          const messageStr = Buffer.from(rawData.toString()).toString("utf-8");
          const parsedMessage = JSON.parse(messageStr);

          // Validate the message using schema validation
          const validationResult = validateMessageUnion(parsedMessage);

          if (!validationResult.success) {
            const botId = parsedMessage.botId;
            const messageType = parsedMessage.type;
            const formattedDetails = validationResult.details
              ? formatValidationError(validationResult.details)
              : undefined;
            this.logger.error(
              `VALIDATION_ERROR [${messageType}] bot=${botId}\n` +
                `  Error: ${validationResult.error}\n` +
                (formattedDetails ? `  Details: ${formattedDetails}\n` : "") +
                `  Message: ${JSON.stringify(parsedMessage, null, 2)}`,
            );

            if (botId && messageType?.startsWith("trade_")) {
              this.gameSessionManager.recordTradeEvent(
                botId,
                `validation_fail:${messageType}`,
                {
                  error: validationResult.error,
                },
              );
            }

            const criticalTradeEvents = [
              "trade_started",
              "trade_accept_requested",
            ];
            if (botId && criticalTradeEvents.includes(messageType)) {
              this.handleCriticalValidationFailure(
                botId,
                ws.id,
                messageType,
                validationResult.error ?? "Unknown validation error",
                parsedMessage,
                formattedDetails,
              );
            }
            return;
          }

          message = validationResult.data as WebSocketMessage;
        } catch (error: unknown) {
          this.logger.error("INVALID_MESSAGE", error);
          return;
        }

        // Record trade events for per-bot history
        if (message.type.startsWith("trade_")) {
          const meta = buildTradeHistoryMeta(message);
          this.gameSessionManager.recordTradeEvent(
            message.botId,
            `recv:${message.type}`,
            Object.keys(meta).length > 0 ? meta : undefined,
          );
        }

        // Handle bot action responses with messageId FIRST (highest priority)
        if (message.messageId && message.type === "bot_action_response") {
          this.botCommunicationManager.handleResponse(
            message.messageId,
            message,
          );
          return;
        }

        // Only log in development mode
        if (process.env.NODE_ENV === "development") {
          this.logger.log(`Handling message: ${message.type}`);
        }

        // on_connect is processed async via the per-bot queue, so a pre-auth
        // frame just means it hasn't landed yet — drop it, don't kill the socket.
        if (!ws.id && message.type !== "on_connect") return;

        // Handle the event using the event manager
        try {
          const handled = await this.eventManager.handleEvent(
            message.type as EventType,
            message,
            ws,
            Date.now(),
          );
          if (!handled && process.env.NODE_ENV === "development") {
            this.logger.warn(`Unhandled event type: ${message.type}`);
          }
        } catch (handlerError: unknown) {
          this.logger.error(`Handler error for ${message.type}:`, handlerError);
        }
      } catch (error: unknown) {
        this.logger.error("Message handling error:", error);
        // Send a general error response if WebSocket is still open
        if (ws.readyState === WebSocket.OPEN) {
          this.logger.error(
            `INTERNAL_ERROR: Internal server error: ${error instanceof Error ? error.message : "Unknown error"}`,
          );
        }
      }
    });

    // Handle connection close
    ws.on("close", (code: number, reason: string) => {
      // A stale socket's delayed close must not evict a newer reconnected one
      if (ws.id && this.wsManager.getConnection(ws.id) === ws) {
        this.logger.log(
          `Bot ${ws.id} disconnected with code ${code}: ${reason}`,
        );

        this.gameSessionManager.updateBotState(ws.id, {
          isConnected: false,
          isAuthenticated: false,
          currentTrade: null,
        });
        this.wsManager.removeConnection(ws.id);
        this.botService.handleDisconnection(ws.id, ws);
        this.botStatePublisher.publish(ws.id);
      } else {
        this.logger.log(`Connection closed with code ${code}: ${reason}`);
      }
    });
  }
}
