import { PlayerLeftMessage } from '../../../../socket/ws/schemas/index.js';
import { BaseEventHandler, EventContext } from '../base-handler.js';

/**
 * Handles player leave events in the game
 */
export class PlayerLeftHandler extends BaseEventHandler<PlayerLeftMessage> {
  readonly eventName = 'player_left';

  async handle(message: PlayerLeftMessage, context: EventContext): Promise<void> {
    try {
      const { botId, playerId } = message;

      this.log('info', `Player left`, { botId, playerId });

      const botState = context.gameSessionManager.getBotState(botId);
      if (!botState?.currentTrade) {
        this.log('info', `No active trade for bot`, { botId });
        return;
      }

      const tradeState = botState.currentTrade;

      // Check if the player who left was involved in the current trade
      if (tradeState.userId === playerId.toString()) {
        this.log('warn', `Player involved in trade left the game`, { 
          botId, 
          playerId, 
          tradeId: tradeState.tradeId,
          username: tradeState.username
        });
        
        // Cancel the trade since the user left
        context.gameSessionManager.sendBotAction(botId, 'cancel_trade');
        
        // Clear the trade state
        context.gameSessionManager.clearBotTrade(botId);
        
        this.log('info', `Trade cancelled due to player leaving`, { 
          tradeId: tradeState.tradeId,
          botId,
          playerId
        });
      } else {
        this.log('info', `Player left but not involved in current trade`, { 
          botId, 
          playerId,
          tradeUserId: tradeState.userId
        });
      }

    } catch (error) {
      await this.handleError(error, context);
    }
  }

  async validate(message: PlayerLeftMessage, context: EventContext): Promise<boolean> {
    if (!message.botId || !message.playerId) {
      this.log('warn', 'Missing required fields in player left message', {
        hasBotId: !!message.botId,
        hasPlayerId: !!message.playerId
      });
      return false;
    }

    return true;
  }
}
