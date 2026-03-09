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
import { TRADE_INTEGRITY_WEBHOOK } from "../../constants/webhook.constants";
import { BotService } from "../bot/bot.service";
import { BotCommunicationManagerService } from "./bot-communication-manager.service";
import { EventManagerService } from "./event-manager.service";
import { GameSessionManagerService } from "./game-session-manager.service";
import type { EventType, WebSocketMessage } from "./schemas";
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

  constructor(
    private readonly httpAdapterHost: HttpAdapterHost,
    private readonly wsManager: WebSocketManagerService,
    private readonly eventManager: EventManagerService,
    private readonly botCommunicationManager: BotCommunicationManagerService,
    private readonly gameSessionManager: GameSessionManagerService,
    private readonly botService: BotService,
  ) {}

  onModuleInit(): void {
    const server = this.httpAdapterHost.httpAdapter.getHttpServer();

    this.wss = new WebSocketServer({
      server,
      path: "/bot",
      perMessageDeflate: {
        zlibDeflateOptions: {
          level: 1,
        },
        clientNoContextTakeover: true,
        serverNoContextTakeover: true,
        concurrencyLimit: 10,
        threshold: 1024,
      },
    });

    this.initializeConnections();
    this.setupPeriodicCleanup();

    this.logger.log("WebSocket server initialized on /bot path");
  }

  onModuleDestroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
    if (this.wss) {
      this.wss.close();
      this.logger.log("WebSocket server closed");
    }
  }

  private initializeConnections(): void {
    this.wss.on("connection", async (ws: BotWebSocket) => {
      // Bot registration and message handling
      this.setupMessageHandling(ws);
    });
  }

  private setupPeriodicCleanup(): void {
    // Clean up expired operations every 30 seconds
    this.cleanupInterval = setInterval(() => {
      try {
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
    botId: string,
    messageType: string,
    error: string,
  ): void {
    this.logger.error(
      `Critical trade validation failure for bot ${botId}: ${messageType} - ${error}`,
    );

    this.gameSessionManager
      .declineTrade(botId)
      .catch((err) =>
        this.logger.error(
          `Failed to decline trade for bot ${botId} after validation failure`,
          err,
        ),
      );
    this.gameSessionManager.clearBotTrade(botId);

    sendDiscordNotification(
      `**Zod Validation Failure — Trade Rejected**\n` +
        `- **Event:** ${messageType}\n` +
        `- **Bot ID:** ${botId}\n` +
        `- **Error:** ${error}`,
      TRADE_INTEGRITY_WEBHOOK,
    );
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
            this.logger.error("VALIDATION_ERROR", {
              botId,
              error: validationResult.error,
              details: validationResult.details
                ? formatValidationError(validationResult.details)
                : undefined,
              parsedMessage,
            });

            const criticalTradeEvents = [
              "trade_started",
              "trade_accept_requested",
              "trade_completed",
            ];
            if (botId && criticalTradeEvents.includes(messageType)) {
              this.handleCriticalValidationFailure(
                botId,
                messageType,
                validationResult.error ?? "Unknown validation error",
              );
            }
            return;
          }

          message = validationResult.data as WebSocketMessage;
        } catch (error: unknown) {
          this.logger.error("INVALID_MESSAGE", error);
          return;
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

        // Check authentication for all messages except on_connect
        if (!ws.id && message.type !== "on_connect") {
          this.logger.error(
            "NOT_AUTHENTICATED: Authentication required before sending other messages",
          );
          return ws.close(4003, "Not authenticated");
        }

        // Handle the event using the event manager
        try {
          const handled = await this.eventManager.handleEvent(
            message.type as EventType,
            message,
            ws,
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
    ws.on("close", async (code: number, reason: string) => {
      if (ws.id) {
        this.logger.log(
          `Bot ${ws.id} disconnected with code ${code}: ${reason}`,
        );

        // Update in-memory game session state to reflect disconnection
        this.gameSessionManager.updateBotState(ws.id, {
          isConnected: false,
          isAuthenticated: false,
          currentTrade: null,
        });

        // Remove the connection from the WebSocketManager
        this.wsManager.removeConnection(ws.id);

        // Notify the BotManager of disconnection
        this.botService.handleDisconnection(ws.id);
      } else {
        this.logger.log(
          `Unidentified connection closed with code ${code}: ${reason}`,
        );
      }
    });
  }
}
