import { botManager } from '../../../../bot-management/index.js';
import { sendDiscordNotification } from '../../../../bot-management/utils/notify.js';
import { BLOCK_WARN_MESSAGE } from '../../../../constants/bot.constants.js';
import { robloxBlockQueueService } from '../../../../services/roblox-block-queue.service.js';
import type { PlayerJoinedMessage } from '../../schemas/index.js';
import { checkImpersonation } from '../../utils/impersonation-detection.js';
import { BaseEventHandler } from '../base-handler.js';

const IMPERSONATION_WEBHOOK_URL =
  'https://canary.discord.com/api/webhooks/1467348190016704795/hqHj3aeY2TOPa80zH-_WQ6PM1NLxlJsyFhGWyzrK7ZtFnWFLCZ_z0q6H7VbPGNwkbazO';

/**
 * Handles player join events in the game
 */
export class PlayerJoinedHandler extends BaseEventHandler<PlayerJoinedMessage> {
  readonly eventName = 'player_joined';

  async handle(message: PlayerJoinedMessage) {
    try {
      const { botId, displayName, username, playerId } = message;

      this.log('info', `Player joined`, { botId, displayName, username, playerId });

      // Check if this player is a registered user
      const user = await this.userService.getUser(username);

      // Check if user has an active trade
      const userTrade = await this.tradeService.getUserTrade(username);

      // Check if user needs inventory request
      const { recentRequestId } = await this.inventoryService.recentInventoryRequest(username);

      const usernameCheck = checkImpersonation(username);
      const displayCheck = checkImpersonation(displayName);
      const isLikelyImpersonator = usernameCheck.isImpersonator || displayCheck.isImpersonator;

      // Notify about impersonation attempts
      const hasSwapPattern = usernameCheck.hasSwap || displayCheck.hasSwap;
      if (hasSwapPattern) {
        const type = isLikelyImpersonator ? 'IMPERSONATOR' : 'SUSPICIOUS (swap only)';
        sendDiscordNotification(
          `**${type}** detected:\n` +
            `Username: \`${username}\`\n` +
            `Display: \`${displayName}\`\n` +
            `Player ID: \`${playerId}\`\n` +
            `Bot ID: \`${botId}\``,
          IMPERSONATION_WEBHOOK_URL
        );
      }

      const isBot = await botManager.db.getBotById(playerId.toString());

      const isBanned = await this.userService.isBanned(playerId.toString());

      const hasNoTradeOrInventoryRequest = !userTrade && !recentRequestId;

      const isBlockable =
        (hasNoTradeOrInventoryRequest || isLikelyImpersonator || isBanned || !user) && !isBot;

      // If user has no active trade and no inventory request, block them (unless they're an admin or a bot)
      if (isBlockable) {
        this.log('info', `Checking if user should be blocked`, {
          robloxUsername: username,
          displayName,
          playerId,
          isLikelyImpersonator,
        });

        return robloxBlockQueueService.blockUser(playerId, botId);
      }

      // Handle inventory request
      if (recentRequestId) {
        this.log('info', `Requesting inventory for user`, { robloxUsername: username });

        // wait 10 seconds for the user to load and send them the message

        await this.fetchAndUpdateUserInventory(botId, username);
        if (!userTrade) {
          robloxBlockQueueService.addDelayedBlock(playerId, botId);
          setTimeout(async () => {
            const players = await this.gameSessionManager.getAllLobbyPlayers(botId);

            if (players.some((player) => player.username === username))
              this.gameSessionManager.sendUserMessage(
                botId,
                'chat_message',
                username,
                `Your inventory has been fetched. ${BLOCK_WARN_MESSAGE}`
              );
          }, 10000);
        }
      }
    } catch (error) {
      this.log('error', `Error handling player joined event`, { error });
    }
  }

  async validate(message: PlayerJoinedMessage): Promise<boolean> {
    if (!message.botId || !message.playerId || !message.displayName || !message.username) {
      this.log('info', 'Missing required fields in player joined message', {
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
