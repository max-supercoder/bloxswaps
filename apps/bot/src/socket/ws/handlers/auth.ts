import { getBotManager, handleSuccessfulConnection } from '../../../bot-management/core/bot.manager.js';
import { botConfig } from '../../../config/index.js';
import { BotWebSocket } from '../../../types/connection.types.js';
import { OnConnectMessage } from '../schemas/index.js';
import { wsManager } from '../utils/websocket.utils.js';
import { botStateManager } from './bot-state-manager.js';
import { EventHandler, EventHandlerContext } from './types.js';

export const authHandler: EventHandler<OnConnectMessage> = {
  name: 'auth',

  events: {
    on_connect: async (message: OnConnectMessage, context: EventHandlerContext) => {
      console.log(`[AUTH] Bot ${message.id} attempting authentication`);

      // Validate auth token
      if (!message.authToken || message.authToken !== botConfig.botAuthToken) {
        console.error('AUTH_FAILED', 'Invalid authentication token');
        return context.ws.close(4003, 'Authentication failed');
      }

      // Register the bot
      const success = registerBot(context.ws, message.id);
      if (!success) {
        console.error(`[AUTH] Failed to register bot ${message.id}`);
        return context.ws.close(4004, 'Registration failed');
      }

      console.log(`[AUTH] Bot ${message.id} authenticated and registered successfully`);

      // Send success response
      const bots = await getBotManager().db.getAllBots();
      console.log(`[AUTH] Sending success response to bot ${message.id}`);
      
      // Check if bot is properly registered
      const botConnection = wsManager.getConnection(message.id);
      if (!botConnection) {
        console.error(`[AUTH] Bot ${message.id} not found in WebSocket connections!`);
        return;
      }
      
      console.log(`[AUTH] Bot ${message.id} connection found, sending response`);
      
      try {
        wsManager.sendMessage(message.id, {
          success: true,
          activeBots: bots.map((bot) => bot.id),
        });
        console.log(`[AUTH] Success response sent to bot ${message.id}`);
        
        // Send initial state update
        await botStateManager.sendStateUpdate(message.id, {
          shouldAcceptRequests: true,
          autoAcceptEnabled: true
        });
        console.log(`[AUTH] Initial state update sent to bot ${message.id}`);
      } catch (error) {
        console.error(`[AUTH] Error sending success response to bot ${message.id}:`, error);
      }
    },
  } as any,
};

/**
 * Register a bot with the WebSocket manager
 */
function registerBot(ws: BotWebSocket, botId: string): boolean {
  if (!botId) {
    console.error('[REGISTER] Missing bot ID');
    return false;
  }

  // Clean up existing connection if same ID
  const existingWs = wsManager.getConnection(botId);
  if (existingWs) {
    console.log(`[REGISTER] Closing existing connection for bot ${botId}`);
    try {
      existingWs.close(4009, 'Duplicate connection');
    } catch (err) {
      console.error(`Error closing existing connection for bot ${botId}:`, err);
    }
    wsManager.removeConnection(botId);
  }

  // Set bot ID and register connection
  ws.id = botId;
  wsManager.registerConnection(botId, ws);

  // Notify bot manager and create bot state
  handleSuccessfulConnection(botId, ws);
  botStateManager.createBotState(botId);

  console.log(`[REGISTER] Bot ${botId} registered successfully`);
  return true;
}
