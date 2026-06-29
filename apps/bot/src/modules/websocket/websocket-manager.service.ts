import type { Bot } from "@bloxswaps/database";
import { PrismaService } from "@bloxswaps/nest";
import { Injectable, Logger } from "@nestjs/common";
import * as WebSocket from "ws";
import type { BotWebSocket } from "../../common/types/connection.types";
import { MAX_WS_BACKPRESSURE_BYTES } from "../../constants/bot.constants";
import { BotCommunicationManagerService } from "./bot-communication-manager.service";
import { Resolvable } from "./resolvable";

// Send options interface
interface SendOptions {
  messageId?: string;
  timeoutMs?: number;
}

/**
 * WebSocket connection manager to avoid repetitive parameter passing
 */
@Injectable()
export class WebSocketManagerService {
  private readonly logger = new Logger(WebSocketManagerService.name);
  private connections: Map<string, WebSocket | BotWebSocket> = new Map();

  constructor(
    private readonly botCommunicationManager: BotCommunicationManagerService,
    private readonly prisma: PrismaService,
  ) {}

  // Register a new WebSocket connection
  registerConnection(botId: string, ws: WebSocket | BotWebSocket): this {
    const existing = this.connections.get(botId);
    // Terminate a stale socket so its delayed close can't evict this new one
    if (existing && existing !== ws) existing.terminate();
    this.connections.set(botId, ws);
    return this;
  }

  // Alias for registerConnection to maintain API consistency
  addBot(botId: string, ws: WebSocket | BotWebSocket): this {
    return this.registerConnection(botId, ws);
  }

  // Remove a WebSocket connection
  removeConnection(botId: string): this {
    const removed = this.connections.delete(botId);
    if (removed) {
      this.logger.log(`Removed WebSocket connection for bot: ${botId}`);
    }
    return this;
  }

  // Get a WebSocket connection by botId
  getConnection(botId: string): WebSocket | BotWebSocket | undefined {
    return this.connections.get(botId);
  }

  // Get all active connections
  getAllConnections(): Map<string, WebSocket | BotWebSocket> {
    return this.connections;
  }

  // Get available bot - eliminates repetitive code pattern in handlers
  async getAvailableBot(): Promise<{
    botId: string;
    connection: WebSocket | BotWebSocket;
  } | null> {
    try {
      // Get all MM2 bots from the database
      const bots = await this.prisma.bot.findMany({ where: { enabled: true } });
      const botIds = bots.map((bot: Bot) => bot.id);

      // Find the first available MM2 bot among active connections
      const botEntry = Array.from(this.connections.entries()).find(([botId]) =>
        botIds.includes(botId),
      );

      if (botEntry) {
        const [botId, connection] = botEntry;
        return { botId, connection };
      }

      this.logger.warn("No active bot found");
      return null;
    } catch (error) {
      this.logger.error("Error finding available bot:", error);
      return null;
    }
  }

  // Send a message to a specific bot with optional response tracking
  async sendMessage(
    botId: string,
    data: Record<string, unknown>,
    options: SendOptions = {},
  ): Promise<unknown> {
    const { messageId, timeoutMs = 10000 } = options; // Reduced timeout from 30s to 10s

    // Only log in debug mode or for errors
    if (process.env.NODE_ENV === "development") {
      this.logger.log(
        `Sending message to bot ${botId}: ${JSON.stringify({ messageId, hasData: !!data })}`,
      );
    }

    const ws = this.connections.get(botId);
    if (!ws) {
      const error = `No connection found for bot ${botId}`;
      this.logger.warn(error);
      throw new Error(error);
    }

    try {
      if (ws.readyState === WebSocket.WebSocket.OPEN) {
        // A backed-up send buffer means the bot isn't draining frames — treat it as unresponsive, fail fast
        if (ws.bufferedAmount > MAX_WS_BACKPRESSURE_BYTES)
          throw new Error(
            `Bot ${botId} WebSocket backpressure ${ws.bufferedAmount}B exceeds ${MAX_WS_BACKPRESSURE_BYTES}B, treating as unresponsive`,
          );

        // Handle both old format (Record<string, unknown>) and new format (BotActionRequest)
        const message =
          typeof data === "object" && data !== null && "type" in data
            ? { ...data, messageId, timestamp: Date.now() }
            : { messageId, timestamp: Date.now(), ...data };

        // If messageId is provided and not empty, track the response using Resolvable
        if (messageId && messageId.trim() !== "") {
          // Create a resolvable for this message
          const resolvable = new Resolvable(timeoutMs, messageId);

          // Add to pending operations
          this.botCommunicationManager.addPendingOperation(
            messageId,
            resolvable,
          );

          try {
            // Send the message
            ws.send(JSON.stringify(message));

            // Wait for response
            const response = await resolvable.getPromise();
            return response;
          } finally {
            // Clean up
            this.botCommunicationManager.removePendingOperation(messageId);
            resolvable.destroy();
          }
        } else {
          // No response tracking needed - send directly
          ws.send(JSON.stringify(message));
          return true;
        }
      } else {
        const error = `WebSocket for bot ${botId} not open, message not sent: ${JSON.stringify({ messageId, data })}`;
        this.logger.warn(error);
        throw new Error(error);
      }
    } catch (error) {
      this.logger.error(`Error sending message to bot ${botId}:`, error);
      throw error;
    }
  }

  // Clean up expired responses
  cleanupExpiredResponses(): void {
    this.botCommunicationManager.cleanupExpiredOperations();
  }
}
