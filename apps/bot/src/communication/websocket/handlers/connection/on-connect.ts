import { getBotManager, handleSuccessfulConnection } from '../../../../bot-management/core/bot.manager.js';
import { botConfig } from '../../../../config/index.js';
import { OnConnectMessage } from '../../../../socket/ws/schemas/index.js';
import { wsManager } from '../../../../socket/ws/utils/websocket.utils.js';
import { BaseEventHandler, EventContext } from '../base-handler.js';

/**
 * Handles bot connection and authentication
 * Replaces the old 'set_bot' event with cleaner naming
 */
export class OnConnectHandler extends BaseEventHandler<OnConnectMessage> {
  readonly eventName = 'on_connect';

  async handle(message: OnConnectMessage, context: EventContext): Promise<void> {
    try {
      const { id: botId, authToken } = message;
      
      this.log('info', `Bot connection attempt`, { botId, hasToken: !!authToken });

      // Validate auth token
      if (!this.isValidAuthToken(authToken)) {
        this.log('warn', `Invalid auth token for bot ${botId}`);
        context.ws.close(1008, 'Invalid authentication token');
        return;
      }

      // Get bot manager and validate bot
      const botManager = getBotManager();
      const bot = await botManager.db.getBotById(botId);
      
      if (!bot) {
        this.log('warn', `Bot not found in database`, { botId });
        context.ws.close(1008, 'Bot not found');
        return;
      }

      // Set up WebSocket properties
      context.ws.id = botId;
      context.ws.isAuthenticated = true;

      // Register with WebSocket manager
      (wsManager as any).addBot(botId, context.ws);

      // Handle successful connection
      handleSuccessfulConnection(botId, context.ws);

      // Create bot state in game session manager
      context.gameSessionManager.createBotState(botId);

      // Send initial state update
      await context.gameSessionManager.sendStateUpdate(botId, {
        shouldAcceptRequests: true
      });

      this.log('info', `Bot connected successfully`, { 
        botId, 
        botName: bot.name,
        isAuthenticated: true 
      });

    } catch (error) {
      await this.handleError(error, context, 'Failed to handle bot connection');
      context.ws.close(1011, 'Internal server error');
    }
  }

  async validate(message: OnConnectMessage, _context: EventContext): Promise<boolean> {
    if (!message.id || !message.authToken) {
      this.log('warn', 'Missing required fields in connection message', { 
        hasId: !!message.id, 
        hasToken: !!message.authToken 
      });
      return false;
    }

    return true;
  }

  private isValidAuthToken(token: string): boolean {
    return token === botConfig.botAuthToken;
  }
}
