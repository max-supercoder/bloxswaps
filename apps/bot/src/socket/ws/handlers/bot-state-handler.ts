import { prisma, TradeRole, TradeStatus } from '@bloxswaps/database';
import { MESSAGE_TYPES } from '../../../constants/messaging.constants.js';
import {
  AcceptTradeRequestMessage,
  AddBotItemsMessage,
  CancelTradeMessage,
  CheckShouldAcceptRequestsMessage,
  CheckTradeFraudMessage,
  CheckUserTradeMessage,
  GetBotStatusMessage,
  SetAutoAcceptMessage,
  TradeAcceptRequestedMessage,
  TradeCompletedMessage,
  TradeDeclinedMessage,
  TradeStartedMessage,
  TradeUpdatedMessage,
  ValidateAndAcceptMessage,
  ValidateBotInventoryMessage,
  ValidateTradeItemsMessage,
  ValidateUserEligibilityMessage,
  ValidateUserInventoryMessage
} from '../schemas/index.js';
import { tradeService } from '../services/trade.js';
import { tradingDecisionService } from '../services/trading-decision.js';
import { wsManager } from '../utils/websocket.utils.js';
import { botStateManager, TradeState } from './bot-state-manager.js';
import { EventHandler, EventHandlerContext } from './types.js';

const ALL_ITEM_DETAILS = await prisma.itemDetails.findMany();

const getItemNameFromInGameName = (inGameName: string) => {
  console.log('inGameName', inGameName);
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
          userLevel: gameData.userLevel || 0,
          userPrestige: gameData.userPrestige || 0,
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
        userLevel: gameData.userLevel || 0,
        userPrestige: gameData.userPrestige || 0,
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
      const actualItems = tradeItems.receiveItems

      // Validate trade items
      const validation = await tradingDecisionService.validateTradeItems(
        tradeState.tradeId,
        actualItems,
        trade.items.filter((item) => item.tradeRole === TradeRole.GIVE).map((item) => ({
          name: item.itemDetails.inGameName,
          quantity: item.quantity,
          category: item.itemDetails.type,
        }))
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

    // Bot Control Actions
    set_auto_accept: async (message: SetAutoAcceptMessage, context: EventHandlerContext) => {
      const { botId, enabled } = message;
      
      botStateManager.updateBotState(botId, {
        autoAcceptEnabled: enabled,
      });

      wsManager.sendMessage(context.senderId, message.messageId || '', {
        success: true,
        message: `Auto-accept ${enabled ? 'enabled' : 'disabled'} for bot ${botId}`,
      });
    },

    // Bot Status Queries
    get_bot_status: async (message: GetBotStatusMessage, context: EventHandlerContext) => {
      const { botId } = message;
      
      const botState = botStateManager.getBotState(botId);
      
      wsManager.sendMessage(context.senderId, message.messageId || '', {
        botState
      });
    },

    // Legacy trading decision events (for backward compatibility)
    accept_trade_request: async (message: AcceptTradeRequestMessage, context: EventHandlerContext) => {
      const { tradeId, userId, botId, gameData } = message;
      
      const decision = await tradingDecisionService.makeTradingDecision(
        tradeId,
        userId,
        botId,
        'VALIDATE_AND_ACCEPT',
        undefined,
        gameData ? {
          userLevel: gameData.userLevel,
          userPrestige: gameData.userPrestige,
          userInventory: gameData.userInventory,
          botInventory: gameData.botInventory,
        } : undefined
      );

      wsManager.sendMessage(context.senderId, message.messageId || '', {
        action: decision.action,
        reason: decision.reason,
        message: decision.message,
        data: decision.data
      });
    },

    check_user_trade: async (message: CheckUserTradeMessage, context: EventHandlerContext) => {
      const { tradeId, userId, botId, gameData } = message;
      
      const decision = await tradingDecisionService.makeTradingDecision(
        tradeId,
        userId,
        botId,
        'CHECK_USER_TRADE',
        undefined,
        gameData ? {
          userLevel: gameData.userLevel,
          userPrestige: gameData.userPrestige,
          userInventory: gameData.userInventory,
          botInventory: gameData.botInventory,
        } : undefined
      );

      wsManager.sendMessage(context.senderId, message.messageId || '', {
        action: decision.action,
        reason: decision.reason,
        message: decision.message,
        data: decision.data
      });
    },

    add_bot_items: async (message: AddBotItemsMessage, context: EventHandlerContext) => {
      const { tradeId, userId, botId, gameData } = message;
      
      const decision = await tradingDecisionService.makeTradingDecision(
        tradeId,
        userId,
        botId,
        'ADD_BOT_ITEMS',
        undefined,
        gameData ? {
          userLevel: gameData.userLevel,
          userPrestige: gameData.userPrestige,
          userInventory: gameData.userInventory,
          botInventory: gameData.botInventory,
        } : undefined
      );

      wsManager.sendMessage(context.senderId, message.messageId || '', {
        action: decision.action,
        reason: decision.reason,
        message: decision.message,
        data: decision.data
      });
    },

    validate_and_accept: async (message: ValidateAndAcceptMessage, context: EventHandlerContext) => {
      const { tradeId, userId, botId, actualItems, gameData } = message;
      
      const decision = await tradingDecisionService.makeTradingDecision(
        tradeId,
        userId,
        botId,
        'VALIDATE_AND_ACCEPT',
        { actualItems },
        gameData ? {
          userLevel: gameData.userLevel,
          userPrestige: gameData.userPrestige,
          userInventory: gameData.userInventory,
          botInventory: gameData.botInventory,
        } : undefined
      );

      wsManager.sendMessage(context.senderId, message.messageId || '', {
        action: decision.action,
        reason: decision.reason,
        message: decision.message,
        data: decision.data
      });
    },

    cancel_trade: async (message: CancelTradeMessage, context: EventHandlerContext) => {
      const { tradeId, userId, reason } = message;
      
      const decision = await tradingDecisionService.makeTradingDecision(
        tradeId,
        userId,
        context.senderId, // botId
        'CANCEL_TRADE',
        { reason }
      );

      wsManager.sendMessage(context.senderId, message.messageId || '', {
        action: decision.action,
        reason: decision.reason,
        message: decision.message,
        data: decision.data
      });
    },

    // Validation events
    validate_user_eligibility: async (message: ValidateUserEligibilityMessage, context: EventHandlerContext) => {
      const { userId, gameData } = message;
      
      const validation = await tradingDecisionService.validateUserEligibility(
        userId, 
        gameData ? {
          userLevel: gameData.userLevel,
          userPrestige: gameData.userPrestige,
          userInventory: gameData.userInventory,
          botInventory: gameData.botInventory,
        } : undefined
      );

      wsManager.sendMessage(context.senderId, message.messageId || '', {
        canTrade: validation.canTrade,
        reason: validation.reason,
        level: validation.level,
        prestige: validation.prestige
      });
    },

    validate_bot_inventory: async (message: ValidateBotInventoryMessage, context: EventHandlerContext) => {
      const { tradeId, botId, gameData } = message;
      
      const validation = await tradingDecisionService.validateBotInventory(
        tradeId, 
        botId, 
        gameData ? {
          userLevel: gameData.userLevel,
          userPrestige: gameData.userPrestige,
          userInventory: gameData.userInventory,
          botInventory: gameData.botInventory,
        } : undefined
      );

      wsManager.sendMessage(context.senderId, message.messageId || '', {
        isValid: validation.isValid,
        reason: validation.reason,
        missingItems: validation.missingItems
      });
    },

    validate_user_inventory: async (message: ValidateUserInventoryMessage, context: EventHandlerContext) => {
      const { tradeId, userId, gameData } = message;
      
      const validation = await tradingDecisionService.validateUserInventory(
        tradeId, 
        userId, 
        gameData ? {
          userLevel: gameData.userLevel,
          userPrestige: gameData.userPrestige,
          userInventory: gameData.userInventory,
          botInventory: gameData.botInventory,
        } : undefined
      );

      wsManager.sendMessage(context.senderId, message.messageId || '', {
        isValid: validation.isValid,
        reason: validation.reason,
        missingItems: validation.missingItems
      });
    },

    validate_trade_items: async (message: ValidateTradeItemsMessage, context: EventHandlerContext) => {
      const { tradeId, actualItems, expectedItems } = message;
      
      const validation = await tradingDecisionService.validateTradeItems(
        tradeId,
        actualItems || [],
        expectedItems
      );

      wsManager.sendMessage(context.senderId, message.messageId || '', {
        isValid: validation.isValid,
        reason: validation.reason,
        missingItems: validation.missingItems,
        extraItems: validation.extraItems
      });
    },

    check_trade_fraud: async (message: CheckTradeFraudMessage, context: EventHandlerContext) => {
      const { tradeId, userId } = message;
      
      const fraudCheck = await tradingDecisionService.checkTradeFraud(tradeId, userId);

      wsManager.sendMessage(context.senderId, message.messageId || '', {
        isFraud: fraudCheck.isFraud,
        reason: fraudCheck.reason
      });
    }
  } as any // Type assertion needed due to Record constraint
}; 