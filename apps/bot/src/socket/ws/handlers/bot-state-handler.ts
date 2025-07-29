import { prisma, TradeStatus } from '@bloxswaps/database';
import { MESSAGE_TYPES } from '../../../constants/messaging.constants.js';
import {
  CheckShouldAcceptRequestsMessage,
  PlayerJoinedMessage,
  PlayerLeftMessage,
  TradeAcceptRequestedMessage,
  TradeCompletedMessage,
  TradeDeclinedMessage,
  TradeStartedMessage,
  TradeUpdatedMessage,
} from '../schemas/index.js';
import { inventoryService } from '../services/inventory.js';
import { tradeService } from '../services/trade.js';
import { userService } from '../services/user.js';
import { wsManager } from '../utils/websocket.utils.js';
import { botStateManager, TradeState } from './bot-state-manager.js';
import { EventHandler, EventHandlerContext } from './types.js';

const ALL_ITEM_DETAILS = await prisma.itemDetails.findMany();

const getItemNameFromInGameName = (inGameName: string) => {
  const itemDetails = ALL_ITEM_DETAILS.find((i) => i.inGameName === inGameName);
  const isChroma = itemDetails?.chroma ? ' (Chroma) ' : '';
  return isChroma + itemDetails?.displayName;
}

export const botStateManagerHandler: EventHandler = {
  name: 'bot_state_manager',

  events: {

    // Check if bot should accept trade requests
    check_should_accept_requests: async (message: CheckShouldAcceptRequestsMessage, context: EventHandlerContext) => {
      const { botId } = message;
      
      const shouldAccept = botStateManager.shouldBotAcceptRequests(botId);

      wsManager.sendMessage(context.senderId, message.messageId || '', {
        shouldAccept,
        reason: shouldAccept ? 'Bot is available for trades' : 'Bot is busy or auto-accept disabled',
      });
    },

    // Trade Events
    trade_started: async (message: TradeStartedMessage, context: EventHandlerContext) => {
      const { botId, userId, username, gameData } = message;
      
      const userTrade = await tradeService.getUserTrade(userId);

      if (!userTrade || !userTrade.trade) {
        botStateManager.sendBotAction(botId, 'decline_trade');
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

      if (userTrade.trade.items.giveItems.length > 0) {
        const itemsNeeded = userTrade.trade.items.giveItems.map((item) => item.quantity + 'x ' + getItemNameFromInGameName(item.name)?.toLowerCase()).join(', ');
        botStateManager.sendUserMessage(botId, MESSAGE_TYPES.ITEMS_NEEDED, username, itemsNeeded);
      }

      // Add bot items if needed
      if (userTrade.trade.items.receiveItems.length > 0) {
        botStateManager.sendBotAction(botId, 'add_items_to_trade', {
          items: userTrade.trade.items.receiveItems
        });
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
        botInventory: gameData.botInventory
      };

      botStateManager.setBotTrade(botId, tradeState);
    },

    trade_accept_requested: async (message: TradeAcceptRequestedMessage) => {
      const { botId, tradeItems } = message;
      
      const botState = botStateManager.getBotState(botId);
      if (!botState?.currentTrade) {
          console.error('Bot state not found for botId', botId);
        botStateManager.sendBotAction(botId, 'decline_trade');
        return;
      }
        
      const trade = await tradeService.getTradeById(botState.currentTrade.tradeId, true);
      if (!trade) {
        console.error('Trade not found for botId', botId);
        botStateManager.sendBotAction(botId, 'decline_trade');
        return;
      }

      const tradeState = botState.currentTrade;

      // Convert TradeItem[] to format expected by validation service
      const actualItems = tradeItems.giveItems;

      // Validate trade items
      const validation = await tradeService.validateTradeItems(
        tradeState.tradeId,
        actualItems
      );

      if (validation.isValid) {
        // Trade is valid - accept
        botStateManager.sendBotAction(botId, 'accept_trade');
        
      } else {
        // Trade is invalid - decline and send message
        botStateManager.sendUserMessage(botId, MESSAGE_TYPES.EXTRA_ITEMS, tradeState.username);
      }
    },

    trade_completed: async (message: TradeCompletedMessage) => {
      const { botId } = message;
      
      const botState = botStateManager.getBotState(botId);
      if (!botState?.currentTrade) return;

      const tradeState = botState.currentTrade;
      tradeState.status = 'COMPLETED';
      
      // Update trade in database
      await tradeService.updateTradeStatus({
        id: tradeState.tradeId,
        status: TradeStatus.COMPLETED,
        userId: tradeState.userId,
        reason: 'Trade completed',
      });

      // Send thank you message
      botStateManager.sendUserMessage(botId, MESSAGE_TYPES.THANK_YOU, tradeState.username);

      // Clear trade state after a delay
      setTimeout(() => {
        botStateManager.clearBotTrade(botId);
      }, 5000);
    },

    trade_declined: async (message: TradeDeclinedMessage) => {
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
      
      const botState = botStateManager.getBotState(botId);
      if (!botState?.currentTrade) return;

      // check if this is a user in the database
      const user = await userService.getUser(playerId.toString());
      if (!user) return;

      // check if the user has an active inventory request
      const { hasPendingRequest, recentRequestId } = await inventoryService.recentInventoryRequest(playerId.toString())
      if (!hasPendingRequest) return;

      // send the bot action to get the user inventory
      botStateManager.sendBotAction(botId, 'get_user_inventory', {
        playerName: playerName,
        requestId: recentRequestId,
      });


    },

    player_left: async (message: PlayerLeftMessage) => {
      const { botId, playerId } = message;
      
      const botState = botStateManager.getBotState(botId);
      if (!botState?.currentTrade) return;

      // are we in a trade with this user?
      if (botState.currentTrade.userId === playerId.toString() && botState.currentTrade.status === 'ACTIVE') {
        botStateManager.sendBotAction(botId, 'cancel_trade');
      }

    },
  } as any // Type assertion needed due to Record constraint
}; 