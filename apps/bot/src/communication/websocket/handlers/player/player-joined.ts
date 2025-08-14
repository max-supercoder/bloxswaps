import { BotManager } from '../../../../bot-management/index.js';
import { ServiceFactory } from '../../../../bot-management/socials/utils/service.factory.js';
import { MESSAGE_TYPES } from '../../../../constants/messaging.constants.js';
import { RobloxBlockQueueService } from '../../../../services/roblox-block-queue.service.js';
import { PlayerJoinedMessage } from '../../schemas/index.js';
import { isImpersonator } from '../../utils/impersonation-detection.js';
import { BaseEventHandler, EventContext } from '../base-handler.js';

/**
 * Handles player join events in the game
 */
export class PlayerJoinedHandler extends BaseEventHandler<PlayerJoinedMessage> {
  readonly eventName = 'player_joined';

  async handle(message: PlayerJoinedMessage, context: EventContext): Promise<void> {
    try {
      const { botId, displayName, username, playerId } = message;

      this.log('info', `Player joined`, { botId, displayName, username, playerId });

      // Check if this player is a registered user
      const user = await context.userService.getUser(playerId.toString());
      const cookie = await ServiceFactory.getInstance()
        .getService('cookieManager')
        .getValidCookie(botId);

      this.log('info', `Found registered user`, {
        displayName,
        username,
        playerId,
        userId: user.id,
        robloxUsername: user.robloxUsername,
      });

      // Check if user has an active trade
      const userTrade = await context.tradeService.getUserTrade(user.robloxUserId);

      // Check if user needs inventory request
      const { recentRequestId } = await context.inventoryService.recentInventoryRequest(
        user.robloxUserId
      );

      const isLikelyImpersonator = isImpersonator(username) || isImpersonator(displayName);

      const isBot = await BotManager.getInstance().db.getBotById(playerId.toString());

      // If user has no active trade and no inventory request, block them (unless they're an admin or a bot)
      if (((!userTrade && !recentRequestId) || isLikelyImpersonator || !user) && !isBot) {
        this.log('info', `Checking if user should be blocked`, {
          robloxUsername: username,
          displayName,
          playerId,
          isLikelyImpersonator,
        });

        try {
          // Get valid cookie for blocking
          const cookieManager = ServiceFactory.getInstance().getService('cookieManager');
          const cookie = await cookieManager.getValidCookie(botId);

          if (cookie) {
            const wasBlocked = await RobloxBlockQueueService.getInstance().blockUser(
              playerId,
              cookie.cookie,
              botId,
              { robloxUsername: username }
            );

            if (wasBlocked) {
              this.log('info', `Successfully queued block for user`, {
                robloxUsername: username,
                playerId,
              });
            } else {
              this.log('info', `Skipped blocking admin user`, {
                robloxUsername: username,
                playerId,
              });
            }
          } else {
            this.log('error', `No valid cookie found for bot ${botId}`);
          }
        } catch (error) {
          this.log('error', `Failed to block user`, {
            robloxUsername: username,
            playerId,
            error,
          });
        }
        return;
      }

      // Handle active trade
      if (userTrade) {
        context.gameSessionManager.sendUserMessage(
          botId,
          MESSAGE_TYPES.TRADE_REQUEST,
          username,
          userTrade.id
        );
      }

      // Handle inventory request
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
              if (!userTrade) {
                if (cookie) {
                  RobloxBlockQueueService.getInstance().blockUser(playerId, cookie.cookie, botId, {
                    robloxUsername: user.robloxUsername,
                  });
                }
              }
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
    if (!message.botId || !message.playerId || !message.displayName || !message.username) {
      this.log('warn', 'Missing required fields in player joined message', {
        hasBotId: !!message.botId,
        hasPlayerId: !!message.playerId,
        hasDisplayName: !!message.displayName,
        hasUsername: !!message.username,
      });
      return false;
    }

    return true;
  }
}
