import { prisma, TradeRole, TradeStatus } from '@bloxswaps/database';
import { MESSAGE_TYPES } from '../../../../constants/messaging.constants.js';
import { TradeWithAllRelations } from '../../../services/trade.js';
import { TradeState } from '../../game-session-manager.js';
import { TradeStartedMessage } from '../../schemas/index.js';
import { BaseEventHandler, EventContext } from '../base-handler.js';

const ALL_ITEM_DETAILS = await prisma.itemDetails.findMany();

/**
 * Handles trade initiation events
 */
export class TradeStartedHandler extends BaseEventHandler<TradeStartedMessage> {
  readonly eventName = 'trade_started';

  async handle(message: TradeStartedMessage, context: EventContext): Promise<void> {
    try {
      const { botId, userId, username, gameData } = message;
      console.log('message', message);

      this.log('info', `Trade started`, { botId, userId, username });

      // Get user's active trade
      const userTrade = await context.tradeService.getUserTrade(userId);



      if (!userTrade) {
        this.log('warn', `No active trade found for user`, { userId, username });
        await Promise.all([
          context.gameSessionManager.declineTrade(botId),
          context.gameSessionManager.clearBotTrade(botId),
        ]);
        return;
      }

      // Create trade state
      const tradeState: TradeState = {
        tradeId: userTrade.id,
        userId,
        username,
        status: 'PENDING',
        startTime: Date.now(),
        lastInteractionTime: Date.now(),
        botItemsAdded: false,
        userItems: [],
        expectedItems: userTrade.items.filter((item) => item.tradeRole === TradeRole.GIVE).map((item) => ({
          name: item.itemDetails.inGameName,
          quantity: item.quantity,
          category: item.itemDetails.type,
        })),
        gameData,
      };

      console.log('tradeState', tradeState);

      context.gameSessionManager.setBotTrade(botId, tradeState);

      // Validate user has required items
      const userInventory = gameData?.userInventory || {};
      const missingItems = tradeState.expectedItems.filter((expectedItem) => {
        const userQuantity = userInventory[expectedItem.name] || 0;
        return userQuantity < expectedItem.quantity;
      });

      if (missingItems.length > 0) {
          await this.handleMissingItems(botId, userTrade, missingItems, context);
          return;
      }

      // Add bot items to trade if needed
      if (userTrade.items.filter((item) => item.tradeRole === TradeRole.RECEIVE).length > 0) {
        const botItems = userTrade.items.filter((item) => item.tradeRole === TradeRole.RECEIVE).map((item) => ({
          name: item.itemDetails.inGameName,
          quantity: item.quantity,
          category: item.itemDetails.type,
        }));

        await Promise.all([
          context.gameSessionManager.addItemsToTrade(botId, botItems),
          context.gameSessionManager.setBotTrade(botId, {
            ...tradeState,
            botItemsAdded: true,
          }),
        ]);
      }

      // Send items needed message
      if (userTrade.items.filter((item) => item.tradeRole === TradeRole.GIVE).length > 0) {
        const itemsNeeded = userTrade.items.filter((item) => item.tradeRole === TradeRole.GIVE)
          .map((item) => `${item.quantity}x ${this.getDisplayName(item.itemDetails.inGameName)}`)
          .join(', ');

        await context.gameSessionManager.sendUserMessage(
          botId,
          MESSAGE_TYPES.ITEMS_NEEDED,
          username,
          itemsNeeded
        );
      }

      this.log('info', `Trade setup completed`, {
        tradeId: tradeState.tradeId,
        botId,
        userId,
        expectedItems: tradeState.expectedItems.length,
        botItemsAdded: tradeState.botItemsAdded,
      });
    } catch (error) {
      await this.handleError(error, context);
    }
  }

  private async handleMissingItems(
    botId: string,
    userTrade: TradeWithAllRelations,
    missingItems: any[],
    context: EventContext
  ): Promise<void> {
    const missingItemsText = missingItems
      .map((item) => `${item.quantity}x ${this.getDisplayName(item.name)}`)
      .join(', ');
    

    await Promise.all([
      context.gameSessionManager.sendUserMessage(
        botId,
        MESSAGE_TYPES.MISSING_ITEMS,
        userTrade.user.robloxUsername,
        missingItemsText
      ),
      context.tradeService.updateTradeStatus({
        id: userTrade.id,
        status: TradeStatus.CANCELLED,
      }),
      context.gameSessionManager.declineTrade(botId),
      context.gameSessionManager.clearBotTrade(botId),
    ]);
    context.gameSessionManager.getUserInventory(botId, userTrade.user.robloxUsername);
  }

  private getDisplayName(inGameName: string): string {
    const itemDetails = ALL_ITEM_DETAILS.find((i) => i.inGameName === inGameName);
    const isChroma = itemDetails?.chroma ? ' (Chroma) ' : '';
    return (isChroma + itemDetails?.displayName)?.toLowerCase() || inGameName.toLowerCase();
  }
}
