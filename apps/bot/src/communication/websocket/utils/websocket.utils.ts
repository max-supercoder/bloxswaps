import { Bot } from '@bloxswaps/database';
import * as WebSocket from 'ws';
import { BotManager } from '../../../bot-management/core/bot.manager.js';
import { BotWebSocket } from '../../../types/connection.types.js';
import { botCommunicationManager } from './bot-communication-manager.js';
import { Resolvable } from './resolvable.js';

// Send options interface
interface SendOptions {
  messageId?: string;
  timeoutMs?: number;
}

// WebSocket connection manager to avoid repetitive parameter passing
export class WebSocketManager {
  private static instance: WebSocketManager;
  private connections: Map<string, WebSocket | BotWebSocket> = new Map();
  private _botManager?: BotManager;

  // Lazy accessor for BotManager instance
  private get botManager(): BotManager {
    if (!this._botManager) {
      this._botManager = BotManager.getInstance();
    }
    return this._botManager;
  }

  // Singleton pattern
  public static getInstance(): WebSocketManager {
    if (!WebSocketManager.instance) {
      WebSocketManager.instance = new WebSocketManager();
    }
    return WebSocketManager.instance;
  }

  // Register a new WebSocket connection
  registerConnection(botId: string, ws: WebSocket | BotWebSocket) {
    this.connections.set(botId, ws);
    return this;
  }

  // Alias for registerConnection to maintain API consistency
  addBot(botId: string, ws: WebSocket | BotWebSocket) {
    return this.registerConnection(botId, ws);
  }

  // Remove a WebSocket connection
  removeConnection(botId: string) {
    const removed = this.connections.delete(botId);
    if (removed) {
      console.log(`Removed WebSocket connection for bot: ${botId}`);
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
  async getAvailableBot(): Promise<{ botId: string, connection: WebSocket | BotWebSocket } | null> {
    try {
      // Get all MM2 bots from the database
      const bots = await this.botManager.db.getAllBots();
      const botIds = bots.map((bot: Bot) => bot.id);

      // Find the first available MM2 bot among active connections
      const botEntry = Array.from(this.connections.entries())
        .find(([botId]) => botIds.includes(botId));

      if (botEntry) {
        const [botId, connection] = botEntry;
        return { botId, connection };
      }

      console.warn(`No active bot found`);
      return null;
    } catch (error) {
      console.error(`Error finding available bot:`, error);
      return null;
    }
  }

  // Send a message to a specific bot with optional response tracking
  async sendMessage(
    botId: string, 
    data: Record<string, any>, 
    options: SendOptions = {}
  ): Promise<any> {
    const { messageId, timeoutMs = 10000 } = options; // Reduced timeout from 30s to 10s
    
    // Only log in debug mode or for errors
    if (process.env.NODE_ENV === 'development') {
      console.log(`[WS] Sending message to bot ${botId}:`, { messageId, hasData: !!data });
    }
    
    const ws = this.connections.get(botId);
    if (!ws) {
      const error = `No connection found for bot ${botId}`;
      console.warn(error);
      throw new Error(error);
    }

    // eslint-disable-next-line no-useless-catch
    try {
      if (ws.readyState === WebSocket.WebSocket.OPEN) {
        // Handle both old format (Record<string, unknown>) and new format (BotActionRequest)
        const message = typeof data === 'object' && data !== null && 'type' in data 
          ? { ...data, messageId, timestamp: Date.now() }
          : { messageId, timestamp: Date.now(), ...data };

        // If messageId is provided and not empty, track the response using Resolvable
        if (messageId && messageId.trim() !== '') {
          // Create a resolvable for this message
          const resolvable = new Resolvable(timeoutMs, messageId);
          
          // Add to pending operations
          botCommunicationManager.addPendingOperation(messageId, resolvable);
          
          try {
            // Send the message
            ws.send(JSON.stringify(message));
            
            // Wait for response
            const response = await resolvable.getPromise();
            return response;
          } finally {
            // Clean up
            botCommunicationManager.removePendingOperation(messageId);
            resolvable.destroy();
          }
        } else {
          // No response tracking needed - send directly
          ws.send(JSON.stringify(message));
          return true;
        }
      } else {
        const error = `WebSocket for bot ${botId} not open, message not sent: ${JSON.stringify({ messageId, data })}`;
        console.warn(error);
        throw new Error(error);
      }
    } catch (error) {
      console.error(`[WS] Error sending message to bot ${botId}:`, error);
      throw error;
    }
  }

  // Clean up expired responses
  cleanupExpiredResponses(): void {
    botCommunicationManager.cleanupExpiredOperations();
  }
}

// Create a singleton instance
export const wsManager = WebSocketManager.getInstance();


export const validateMessage = (ws: WebSocket | BotWebSocket, rawData: WebSocket.RawData) => {
  try {
    // Parse the message
    const messageStr = Buffer.from(rawData.toString()).toString('utf-8');
    let message;

    try {
      message = JSON.parse(messageStr);
    } catch (parseError) {
      // JSON parse error - send specific error response
      const botId = (ws as BotWebSocket).id || 'unknown';
      if (!wsManager.getConnection(botId)) {
        wsManager.registerConnection(botId, ws);
      }
      console.error('INVALID_JSON', 'Message is not valid JSON', { raw: messageStr.substring(0, 100) });
      throw new Error('Invalid JSON format');
    }

    // Validate message structure
    if (!message || typeof message !== 'object') {
      console.error('INVALID_FORMAT', 'Message must be a JSON object');
      throw new Error('Invalid message format - not an object');
    }

    // Validate message type
    if (!message.type) {
      console.error('MISSING_TYPE', 'Message type is required');
      throw new Error('Message type is required');
    }

    // Validate message type is a string
    if (typeof message.type !== 'string') {
      console.error('INVALID_TYPE', 'Message type must be a string');
      throw new Error('Message type must be a string');
    }

    return message;
  } catch (error) {
    console.error('Message validation error:', error);
    throw error;
  }
};

