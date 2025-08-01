import { MESSAGE_TYPES } from '../../../../constants/messaging.constants.js';
import { PlayerJoinedMessage } from '../../schemas/index.js';
import { BaseEventHandler, EventContext } from '../base-handler.js';

/**
 * Handles player join events in the game
 */
export class PlayerJoinedHandler extends BaseEventHandler<PlayerJoinedMessage> {
  readonly eventName = 'player_joined';

  async handle(message: PlayerJoinedMessage, context: EventContext): Promise<void> {
    try {
      const { botId, playerName, playerId } = message;

      this.log('info', `Player joined`, { botId, playerName, playerId });

      // Check if this player is a registered user
      const user = await context.userService.getUser(playerId.toString());

      if (!user) {
        this.log('info', `Player not found in database`, { playerName, playerId });
        return;
      }

      this.log('info', `Found registered user`, {
        playerName,
        playerId,
        userId: user.id,
        robloxUsername: user.robloxUsername,
      });

      // Check if user has an active trade
      const userTrade = await context.tradeService.getUserTrade(user.robloxUserId);

      if (userTrade) {
        context.gameSessionManager.sendUserMessage(
          botId,
          MESSAGE_TYPES.TRADE_REQUEST,
          user.robloxUsername,
          userTrade.id
        );
      }

      // Check if user needs inventory request
      const { recentRequestId } = await context.inventoryService.recentInventoryRequest(user.robloxUserId);

      if (recentRequestId) {
        this.log('info', `Requesting inventory for user`, { robloxUsername: user.robloxUsername });
        // Request user inventory
        context.gameSessionManager
          .getUserInventory(botId, user.robloxUsername)
          .then((inventoryResponse) => {
            if (inventoryResponse.success && inventoryResponse.data?.inventory) {
              context.inventoryService.updateUserInventory(
                user.robloxUserId,
                inventoryResponse.data.inventory
              );
            }
          })
          .catch((error) => {
            this.log('error', `Failed to get inventory for user`, {
              robloxUsername: user.robloxUsername,
              error,
            });
          });
      }
    } catch (error) {
      await this.handleError(error, context);
    }
  }

  async validate(message: PlayerJoinedMessage, context: EventContext): Promise<boolean> {
    if (!message.botId || !message.playerId || !message.playerName) {
      this.log('warn', 'Missing required fields in player joined message', {
        hasBotId: !!message.botId,
        hasPlayerId: !!message.playerId,
        hasPlayerName: !!message.playerName,
      });
      return false;
    }

    return true;
  }
}
