import { getBotManager, handleSuccessfulConnection } from '../../../bot-management/bot.manager.js';
import { botConfig } from '../../../config/index.js';
import { BotWebSocket } from '../../../types/connection.types.js';
import { SetBotMessage } from '../schemas/index.js';
import { wsManager } from '../utils/websocket.utils.js';
import { EventHandler, EventHandlerContext } from './types.js';

export const authHandler: EventHandler<SetBotMessage> = {
  name: 'auth',
  
  events: {
    set_bot: async (message: SetBotMessage, context: EventHandlerContext) => {
      // Validate auth token
      if (!message.authToken || message.authToken !== botConfig.botAuthToken) {
        console.log({
          message,
          botConfig
        });
        console.error('AUTH_FAILED', 'Authentication token is invalid or missing');
        return context.ws.close(4003, 'Authentication failed');
      }

      // Check if bot is already registered
      if (context.ws.id) {
        console.error('BOT_ALREADY_REGISTERED', 'Bot ID already set for this connection');
        return;
      }

      console.log(`[BOT] Registering bot ${message.id}`);

      // Register the bot
      const success = registerBot(context.ws, message.id);
      if (!success) {
        return;
      }

      // Send success response with active bots
      const bots = await getBotManager().db.getAllBots();
      wsManager.sendMessage(message.id, message.messageId || '', {
        success: true,
        activeBots: bots.map(bot => bot.id)
      });
    }
  } as any // Type assertion needed due to Record constraint
};

/**
 * Handle bot registration
 * @param ws WebSocket connection
 * @param botId Bot ID to register
 */
function registerBot(ws: BotWebSocket, botId: string): boolean {
  if (!botId) {
    console.log('MISSING_BOT_ID');
    return false;
  }

  // Cleanup existing connection if same ID
  const existingWs = wsManager.getConnection(botId);
  if (existingWs) {
    try {
      (existingWs as any).close(4009, 'Duplicate connection');
    } catch (err) {
      console.error(`Error closing existing connection for bot ${botId}:`, err);
    }
    wsManager.removeConnection(botId);
  }

  ws.id = botId;

  // Register the connection with the WebSocketManager
  wsManager.registerConnection(botId, ws);

  // Notify the bot manager of successful connection
  handleSuccessfulConnection(botId, ws);

  console.log(`Bot ${botId} registered successfully`);
  return true;
}
