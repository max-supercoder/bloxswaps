import * as WebSocket from 'ws';
import { BotManager } from '../../bot-management/bot.manager.js';
import { BotWebSocket } from '../../types/connection.types.js';
import { Bot, BotType } from '@bloxswaps/database';
import { BotsRegistry } from '../../types/connection.types.js';
import { sendDiscordNotification } from '../../bot-management/utils/notify.js';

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

  // Send a message to a specific bot
  sendMessage(botId: string, messageId: string, data: Record<string, unknown> = {}) {
    const ws = this.connections.get(botId);
    if (!ws) {
      console.warn(`No connection found for bot ${botId}`);
      return false;
    }

    try {
      if (ws.readyState === WebSocket.WebSocket.OPEN) {
        const message = {
          messageId,
          timestamp: Date.now(),
          ...data
        };
        ws.send(JSON.stringify(message));
        return true;
      } else {
        console.warn(`WebSocket for bot ${botId} not open, message not sent:`, { messageId, data });
        return false;
      }
    } catch (error) {
      console.error(`Failed to send message for bot ${botId}:`, error);
      return false;
    }
  }
}

// Create a singleton instance
export const wsManager = WebSocketManager.getInstance();

// Single exported function for sending messages
export const sendMessage = (botId: string, messageId: string, data: Record<string, unknown> = {}) => {
  return wsManager.sendMessage(botId, messageId, data);
};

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
      const botId = (ws as BotWebSocket).id || 'unknown';
      console.error('INVALID_FORMAT', 'Message must be a JSON object');
      throw new Error('Invalid message format - not an object');
    }

    // Validate message type
    if (!message.type) {
      const botId = (ws as BotWebSocket).id || 'unknown';
      console.error('MISSING_TYPE', 'Message type is required');
      throw new Error('Message type is required');
    }

    // Validate message type is a string
    if (typeof message.type !== 'string') {
      const botId = (ws as BotWebSocket).id || 'unknown';
      console.error('INVALID_TYPE', 'Message type must be a string');
      throw new Error('Message type must be a string');
    }

    return message;
  } catch (error) {
    console.error('Message validation error:', error);
    throw error;
  }

};

// Shared bot registry for all lobby coordination
export const botRegistry: BotsRegistry = {};

// Helper function to get same lobby storage bots
export const getLobbyStorageBots = (botId: string): string[] => {
  const senderBot = botRegistry[botId];
  if (!senderBot?.linkCode) return [];

  return Object.entries(botRegistry)
    .filter(([id, bot]) => bot.linkCode === senderBot.linkCode && bot.type === BotType.STORAGE)
    .map(([id]) => id);
};


// Helper function to get first connected storage bot and alert if none found
export const getConnectedStorageBot = async (botId: string): Promise<string | null> => {
  const storageBots = getLobbyStorageBots(botId);
  const connectedStorageBot = storageBots.find(storageBotId => wsManager.getConnection(storageBotId));

  if (storageBots.length > 0 && !connectedStorageBot) {
    const senderBot = botRegistry[botId];
    const linkCode = senderBot?.linkCode || 'unknown';

    // Send Discord webhook
    try {
      await sendDiscordNotification(`⚠️ No storage bot found in this lobby '${linkCode}'`);
    } catch (error) {
      console.error('Failed to send Discord webhook:', error);
    }
  }

  return connectedStorageBot || null;
};