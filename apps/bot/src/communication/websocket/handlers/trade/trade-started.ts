import { prisma } from '@bloxswaps/database';
import { MESSAGE_TYPES } from '../../../../constants/messaging.constants.js';
import { TradeStartedMessage } from '../../../../socket/ws/schemas/index.js';
import { TradeState } from '../../game-session-manager.js';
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
      
      this.log('info', `Trade started`, { botId, userId, username });

      // Get user's active trade
      const userTrade = await context.tradeService.getUserTrade(userId);

      if (!userTrade || !userTrade.trade) {
        this.log('warn', `No active trade found for user`, { userId, username });
        await context.gameSessionManager.declineTrade(botId);
        context.gameSessionManager.clearBotTrade(botId);
        return;
      }

      // Create trade state
      const tradeState: TradeState = {
        tradeId: userTrade.trade.id,
        userId,
        username,
        status: 'PENDING',
        startTime: Date.now(),
        lastInteractionTime: Date.now(),
        botItemsAdded: false,
        userItems: [],
        expectedItems: userTrade.trade.items.giveItems.map(item => ({
          name: item.name,
          quantity: item.quantity,
          category: item.category
        })),
        gameData
      };

      context.gameSessionManager.setBotTrade(botId, tradeState);

      // Validate user has required items
      const userInventory = gameData?.userInventory || {};
      const missingItems = tradeState.expectedItems.filter(expectedItem => {
        const userQuantity = userInventory[expectedItem.name] || 0;
        return userQuantity < expectedItem.quantity;
      });

      if (missingItems.length > 0) {
        await this.handleMissingItems(botId, username, missingItems, context);
        return;
      }

      // Add bot items to trade if needed
      if (userTrade.trade.items.receiveItems.length > 0) {
        const botItems = userTrade.trade.items.receiveItems.map(item => ({
          name: item.name,
          quantity: item.quantity,
          category: item.category
        }));

        await context.gameSessionManager.addItemsToTrade(botId, botItems);
        tradeState.botItemsAdded = true;
        context.gameSessionManager.setBotTrade(botId, tradeState);
      }

      // Send items needed message
      if (userTrade.trade.items.giveItems.length > 0) {
        const itemsNeeded = userTrade.trade.items.giveItems
          .map(item => `${item.quantity}x ${this.getDisplayName(item.name)}`)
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
        botItemsAdded: tradeState.botItemsAdded
      });

    } catch (error) {
      await this.handleError(error, context);
    }
  }

  private async handleMissingItems(
    botId: string, 
    username: string, 
    missingItems: any[], 
    context: EventContext
  ): Promise<void> {
    const missingItemsText = missingItems
      .map(item => `${item.quantity}x ${this.getDisplayName(item.name)}`)
      .join(', ');
    
    await context.gameSessionManager.sendUserMessage(
      botId,
      MESSAGE_TYPES.MISSING_ITEMS,
      username,
      missingItemsText
    );
    
    // Decline trade after delay
    setTimeout(async () => {
      await context.gameSessionManager.declineTrade(botId);
      context.gameSessionManager.clearBotTrade(botId);
    }, 5000);
  }

  private getDisplayName(inGameName: string): string {
    const itemDetails = ALL_ITEM_DETAILS.find(i => i.inGameName === inGameName);
    const isChroma = itemDetails?.chroma ? ' (Chroma) ' : '';
    return (isChroma + itemDetails?.displayName)?.toLowerCase() || inGameName.toLowerCase();
  }
}
