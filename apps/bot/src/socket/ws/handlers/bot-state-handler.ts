import { prisma, TradeStatus } from '@bloxswaps/database';
import { BotManager } from '../../../bot-management/core/bot.manager.js';
import { MESSAGE_TYPES } from '../../../constants/messaging.constants.js';
import {
  PlayerJoinedMessage,
  PlayerLeftMessage,
  TradeAcceptRequestedMessage,
  TradeCancelledMessage,
  TradeCompletedMessage,
  TradeStartedMessage,
  TradeUpdatedMessage
} from '../schemas/index.js';
import { inventoryService } from '../services/inventory.js';
import { tradeService } from '../services/trade.js';
import { userService } from '../services/user.js';
import { BotActionResponse, botStateManager, TradeState } from './bot-state-manager.js';
import { EventHandler, EventHandlerContext } from './types.js';


const ALL_ITEM_DETAILS = await prisma.itemDetails.findMany();

const getItemNameFromInGameName = (inGameName: string) => {
  const itemDetails = ALL_ITEM_DETAILS.find((i) => i.inGameName === inGameName);
  const isChroma = itemDetails?.chroma ? ' (Chroma) ' : '';
  return isChroma + itemDetails?.displayName;
};

export const botStateHandler: EventHandler<any> = {
  name: 'bot_state_manager',

  events: {
    // Trade Events
    trade_started: async (message: TradeStartedMessage, context: EventHandlerContext) => {
      const { botId, userId, username, gameData } = message;

      const userTrade = await tradeService.getUserTrade(userId);

      if (!userTrade || !userTrade.trade) {
        await botStateManager.declineTrade(botId);
        botStateManager.clearBotTrade(botId);
        return;
      }

      const tradeState: TradeState = {
        tradeId: userTrade.trade.id,
        userId,
        username,
        status: 'PENDING',
        startTime: Date.now(),
        lastInteractionTime: Date.now(),
        botItemsAdded: false,
        userItems: [],
        expectedItems: [],
        gameData: {
          userInventory: gameData.userInventory,
          botInventory: gameData.botInventory,
        },
      };

      botStateManager.setBotTrade(botId, tradeState);

      // Update trade state with details
      tradeState.expectedItems = userTrade.trade.items.receiveItems;
      tradeState.status = 'ACTIVE';
      botStateManager.setBotTrade(botId, tradeState);

      // Notify bot of state change
      await botStateManager.sendStateUpdate(botId, {
        shouldAcceptRequests: false, // Bot is now busy with trade
      });

      if (userTrade.trade.items.giveItems.length > 0) {
        const itemsNeeded = userTrade.trade.items.giveItems
          .map((item) => item.quantity + 'x ' + getItemNameFromInGameName(item.name)?.toLowerCase())
          .join(', ');
        await botStateManager.sendUserMessage(
          botId,
          MESSAGE_TYPES.ITEMS_NEEDED,
          username,
          itemsNeeded
        );
      }

      // Add bot items if needed
      if (userTrade.trade.items.receiveItems.length > 0) {
        await botStateManager.addItemsToTrade(botId, userTrade.trade.items.receiveItems);
        tradeState.botItemsAdded = true;
        botStateManager.setBotTrade(botId, tradeState);
      }
    },

    trade_updated: async (message: TradeUpdatedMessage) => {
      const { botId, userItems, gameData } = message;

      const botState = botStateManager.getBotState(botId);
      if (!botState?.currentTrade) return;

      const tradeState = botState.currentTrade;

      // Use userItems directly since schema now matches TradeItem[]
      tradeState.userItems = userItems;
      tradeState.lastInteractionTime = Date.now();
      tradeState.gameData = {
        userInventory: gameData.userInventory,
        botInventory: gameData.botInventory,
      };

      botStateManager.setBotTrade(botId, tradeState);
    },

    trade_accept_requested: async (message: TradeAcceptRequestedMessage) => {
      const { botId, tradeItems } = message;

      const botState = botStateManager.getBotState(botId);
      if (!botState?.currentTrade) {
        console.error('Bot state not found for botId', botId);
        await botStateManager.declineTrade(botId);
        return;
      }

      const trade = await tradeService.getTradeById(botState.currentTrade.tradeId, true);
      if (!trade) {
        console.error('Trade not found for botId', botId);
        await botStateManager.declineTrade(botId);
        return;
      }

      const tradeState = botState.currentTrade;

      // Convert TradeItem[] to format expected by validation service
      const actualItems = tradeItems.giveItems;

      // Validate trade items
      const validation = await tradeService.validateTradeItems(tradeState.tradeId, actualItems);

      if (validation.isValid) {
        // Trade is valid - accept
        await botStateManager.acceptTrade(botId);
      } else {
        // Trade is invalid - decline and send message
        await botStateManager.sendUserMessage(
          botId,
          MESSAGE_TYPES.EXTRA_ITEMS,
          tradeState.username
        );
      }
    },

    trade_completed: async (message: TradeCompletedMessage) => {
      const { botId } = message;
      const botManager = BotManager.getInstance();
      const botState = botStateManager.getBotState(botId);
      const bot = await botManager.db.getBotById(botId);

      if (!bot) {
        console.error('Bot not found for botId', botId);
        return;
      }

      const tradeState = botState?.currentTrade;
      if (!tradeState) {
        console.error('Trade state not found for botId', botId);
        console.log('Bot states', botStateManager.getBotState(botId));
        return;
      }

      const user = await userService.getUser(tradeState.userId);

      // Notify bot that it's free to accept requests again
      await botStateManager.sendStateUpdate(botId, {
        shouldAcceptRequests: true,
      });

      // Send thank you message
      botStateManager.sendUserMessage(botId, MESSAGE_TYPES.THANK_YOU, tradeState.username);

      tradeService.updateTradeStatus({
        id: tradeState.tradeId,
        status: TradeStatus.COMPLETED,
        userId: tradeState.userId,
        reason: 'Trade completed',
      });

      botStateManager.clearBotTrade(botId);

      // Update the bot inventory
      botStateManager.getUserInventory(botId, bot.name).then((inventoryResponse) => {
        if (inventoryResponse?.success && inventoryResponse.data?.inventory)
        inventoryService.syncBotInventory({
          id: botId,
          name: bot.name,
          inventory: inventoryResponse.data?.inventory,
          type: 'bot',
          game: 'MM2'
        });
      });

      // Update user inventory
      botStateManager.getUserInventory(botId, user.robloxUsername).then((inventoryResponse) => {
        inventoryService.updateUserInventory({
          userId: tradeState.userId,
          inventory: inventoryResponse.data?.inventory || {},
        });
      });
    },

    trade_cancelled: async (message: TradeCancelledMessage) => {
      const { botId } = message;

      const botState = botStateManager.getBotState(botId);
      if (!botState?.currentTrade) return;

      const tradeState = botState.currentTrade;
      tradeState.status = 'DECLINED';

      // Update trade in database
      await tradeService.updateTradeStatus({
        id: tradeState.tradeId,
        status: TradeStatus.CANCELLED,
        userId: tradeState.userId,
        reason: 'Trade cancelled',
      });

      // Clear trade state after a delay
      setTimeout(() => {
        botStateManager.clearBotTrade(botId);
      }, 5000);
    },

    // Player Events
    player_joined: async (message: PlayerJoinedMessage) => {
      const { botId, playerName, playerId } = message;

      console.log(`[PLAYER_JOINED] Player ${playerName} (${playerId}) joined bot ${botId}`);

      // check if this is a user in the database
      const user = await userService.getUser(playerId.toString());
      if (!user) {
        console.log(`[PLAYER_JOINED] User ${playerId} not found in database`);
        return;
      }

      // check if the user has an active inventory request
      const { hasPendingRequest, recentRequestId } = await inventoryService.recentInventoryRequest(
        playerId.toString()
      );
      console.log(
        `[BOT_STATE_HANDLER] Got inventory request for user ${playerId}:`,
        hasPendingRequest,
        recentRequestId
      );
      if (!hasPendingRequest) {
        console.log(`[PLAYER_JOINED] No pending inventory request for user ${playerId}`);
        return;
      }

      console.log(`[PLAYER_JOINED] Getting inventory for user ${playerId} via bot ${botId}`);

      try {
        // Use the new async method to get user inventory
        const response: BotActionResponse | null = await botStateManager.getUserInventory(
          botId,
          playerName
        );

        console.log(`[BOT_STATE_HANDLER] Got inventory response for user ${playerId}:`, response);

        // If we got a successful response with inventory data, update the database
        if (
          response &&
          response.success &&
          response.data &&
          response.data.action === 'get_user_inventory' &&
          response.data.inventory
        ) {
          // Update the inventory request to mark it as completed
          await prisma.inventoryRequest.update({
            where: { id: recentRequestId },
            data: {
              completedAt: new Date(),
            },
          });

          // Update the user's inventory with the received data
          await inventoryService.updateUserInventory({
            userId: playerId.toString(),
            inventory: response.data.inventory, // Changed from response.data.inventory
          });

          console.log(
            `Updated inventory for user ${playerId} with ${Object.keys(response.data.inventory).length} items`
          );
        } else {
          console.warn(
            `Failed to get inventory for user ${playerId}:`,
            response?.error || 'No response data'
          );
        }
      } catch (error) {
        console.error(`Error getting inventory for user ${playerId}:`, error);
      }
    },

    player_left: async (message: PlayerLeftMessage) => {
      const { botId, playerId } = message;

      const botState = botStateManager.getBotState(botId);
      if (!botState?.currentTrade) return;

      // are we in a trade with this user?
      if (
        botState.currentTrade.userId === playerId.toString() &&
        botState.currentTrade.status === 'ACTIVE'
      ) {
        await botStateManager.cancelTrade(botId);
      }
    },
  } as any, // Type assertion needed due to Record constraint
};
