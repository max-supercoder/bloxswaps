import { TradeStatus } from '@bloxswaps/database';
import { tradeService } from '../services/trade.js';
import { tradingDecisionService } from '../services/trading-decision.js';
import { wsManager } from '../utils/websocket.utils.js';
import { EventHandler, EventHandlerContext } from './types.js';

// Bot State Management Types
interface BotState {
  botId: string;
  isConnected: boolean;
  isAuthenticated: boolean;
  currentTrade: TradeState | null;
  lastActivity: number;
  autoAcceptEnabled: boolean;
  gameData: GameData | null;
}

interface TradeState {
  tradeId: string;
  userId: string;
  username: string;
  status: 'PENDING' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED' | 'DECLINED';
  startTime: number;
  lastInteractionTime: number;
  botItemsAdded: boolean;
  userItems: TradeItem[];
  expectedItems: TradeItem[];
  gameData: GameData;
}

interface TradeItem {
  name: string;
  quantity: number;
  category: string;
}

interface GameData {
  userLevel: number;
  userPrestige: number;
  userInventory: Record<string, { quantity: number }>;
  botInventory: Record<string, { quantity: number }>;
}

type BotAction = 'accept_trade' | 'decline_trade' | 'add_items_to_trade' | 'remove_items_from_trade' | 'update_trade' | 'cancel_trade' | 'complete_trade';

interface BotActionMessage {
  action: BotAction;
  data?: any;
  targetBotId: string;
}

// Bot State Manager
class BotStateManager {
  private botStates: Map<string, BotState> = new Map();

  getBotState(botId: string): BotState | null {
    return this.botStates.get(botId) || null;
  }

  createBotState(botId: string): BotState {
    const state: BotState = {
      botId,
      isConnected: true,
      isAuthenticated: true,
      currentTrade: null,
      lastActivity: Date.now(),
      autoAcceptEnabled: true,
      gameData: null,
    };
    this.botStates.set(botId, state);
    return state;
  }

  updateBotState(botId: string, updates: Partial<BotState>): void {
    const state = this.getBotState(botId);
    if (state) {
      Object.assign(state, updates);
      state.lastActivity = Date.now();
    }
  }

  setBotTrade(botId: string, tradeState: TradeState): void {
    const state = this.getBotState(botId);
    if (state) {
      state.currentTrade = tradeState;
      state.lastActivity = Date.now();
    }
  }

  clearBotTrade(botId: string): void {
    const state = this.getBotState(botId);
    if (state) {
      state.currentTrade = null;
      state.lastActivity = Date.now();
    }
  }

  shouldBotAcceptRequests(botId: string): boolean {
    const state = this.getBotState(botId);
    return state?.autoAcceptEnabled === true && !state?.currentTrade;
  }

  sendBotAction(botId: string, action: BotAction, data?: any): void {
    const actionMessage: BotActionMessage = {
      action,
      data,
      targetBotId: botId,
    };

    console.log({
      botId,
      action,
      data,
      actionMessage,
    });
    
    // Send to specific bot
    wsManager.sendMessage(botId, '', {
      type: 'bot_action',
      ...actionMessage,
    });
  }
}

export const botStateManager = new BotStateManager();

export const botStateManagerHandler: EventHandler = {
  name: 'bot_state_manager',

  events: {

    // Check if bot should accept trade requests
    check_should_accept_requests: async (message: any, context: EventHandlerContext) => {
      const { botId } = message;
      
      const shouldAccept = botStateManager.shouldBotAcceptRequests(botId);

      wsManager.sendMessage(context.senderId, message.messageId, {
        shouldAccept,
        reason: shouldAccept ? 'Bot is available for trades' : 'Bot is busy or auto-accept disabled',
      });
    },

    // Trade Events
    trade_started: async (message: any, context: EventHandlerContext) => {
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
        gameData,
      };

      botStateManager.setBotTrade(botId, tradeState);

      // Update trade state with details
      tradeState.expectedItems = userTrade.trade.items.receiveItems
      tradeState.status = 'ACTIVE';
      botStateManager.setBotTrade(botId, tradeState);

      // Add bot items if needed
      if (userTrade.trade.items.receiveItems.length > 0) {
        botStateManager.sendBotAction(botId, 'add_items_to_trade', {
          items: userTrade.trade.items.receiveItems
        });
        tradeState.botItemsAdded = true;
        botStateManager.setBotTrade(botId, tradeState);
      }
    },

    trade_updated: async (message: any) => {
      const { botId, userItems, gameData } = message;
      
      const botState = botStateManager.getBotState(botId);
      if (!botState?.currentTrade) return;

      const tradeState = botState.currentTrade;
      tradeState.userItems = userItems || [];
      tradeState.lastInteractionTime = Date.now();
      tradeState.gameData = gameData;

      botStateManager.setBotTrade(botId, tradeState);
    },

    trade_accept_requested: async (message: any) => {
      const { botId, gameData } = message;
      
      const botState = botStateManager.getBotState(botId);
      if (!botState?.currentTrade) return;

      const tradeState = botState.currentTrade;
      tradeState.gameData = gameData;

      // Convert TradeItem[] to [string, number, string][] for validation
      const actualItems = tradeState.userItems.map(item => {
        return {
          name: item.name,
          quantity: item.quantity,
          category: item.category,
        }
      });

      // Validate trade items
      const validation = await tradingDecisionService.validateTradeItems(
        tradeState.tradeId,
        actualItems,
        tradeState.expectedItems
      );

      if (validation.isValid) {
        // Trade is valid - accept
        botStateManager.sendBotAction(botId, 'accept_trade');
        tradeState.status = 'COMPLETED';
        botStateManager.setBotTrade(botId, tradeState);
        
        // Update trade in database (placeholder - implement in service)
        await tradeService.updateTradeStatus({
          id: tradeState.tradeId,
          status: TradeStatus.COMPLETED,
          userId: tradeState.userId,
          reason: 'Trade completed',

        });
      } else {
        // Trade is invalid - decline
        botStateManager.sendBotAction(botId, 'decline_trade');
        tradeState.status = 'DECLINED';
        botStateManager.setBotTrade(botId, tradeState);
      }
    },

    trade_completed: async (message: any) => {
      const { botId } = message;
      
      const botState = botStateManager.getBotState(botId);
      if (!botState?.currentTrade) return;

      const tradeState = botState.currentTrade;
      tradeState.status = 'COMPLETED';
      
      // Update trade in database (placeholder - implement in service)
      await tradeService.updateTradeStatus({
        id: tradeState.tradeId,
        status: TradeStatus.COMPLETED,
        userId: tradeState.userId,
        reason: 'Trade completed',
      });

      // Clear trade state after a delay
      setTimeout(() => {
        botStateManager.clearBotTrade(botId);
      }, 5000);
    },

    trade_declined: async (message: any) => {
      const { botId } = message;
      
      const botState = botStateManager.getBotState(botId);
      if (!botState?.currentTrade) return;

      const tradeState = botState.currentTrade;
      tradeState.status = 'DECLINED';
      
      // Update trade in database (placeholder - implement in service)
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
    set_auto_accept: async (message: any, context: EventHandlerContext) => {
      const { botId, enabled } = message;
      
      botStateManager.updateBotState(botId, {
        autoAcceptEnabled: enabled,
      });

      wsManager.sendMessage(context.senderId, message.messageId, {
        success: true,
        message: `Auto-accept ${enabled ? 'enabled' : 'disabled'} for bot ${botId}`,
      });
    },

    // Bot Status Queries
    get_bot_status: async (message: any, context: EventHandlerContext) => {
      const { botId } = message;
      
      const botState = botStateManager.getBotState(botId);
      
      wsManager.sendMessage(context.senderId, message.messageId, {
        botState
      });
    },

    // Legacy trading decision events (for backward compatibility)
    accept_trade_request: async (message: any, context: EventHandlerContext) => {
      const { tradeId, userId, botId, gameData } = message;
      
      const decision = await tradingDecisionService.makeTradingDecision(
        tradeId,
        userId,
        botId,
        'VALIDATE_AND_ACCEPT',
        undefined,
        gameData
      );

      wsManager.sendMessage(context.senderId, message.messageId, {
        action: decision.action,
        reason: decision.reason,
        message: decision.message,
        data: decision.data
      });
    },

    check_user_trade: async (message: any, context: EventHandlerContext) => {
      const { tradeId, userId, botId, gameData } = message;
      
      const decision = await tradingDecisionService.makeTradingDecision(
        tradeId,
        userId,
        botId,
        'CHECK_USER_TRADE',
        undefined,
        gameData
      );

      wsManager.sendMessage(context.senderId, message.messageId, {
        action: decision.action,
        reason: decision.reason,
        message: decision.message,
        data: decision.data
      });
    },

    add_bot_items: async (message: any, context: EventHandlerContext) => {
      const { tradeId, userId, botId, gameData } = message;
      
      const decision = await tradingDecisionService.makeTradingDecision(
        tradeId,
        userId,
        botId,
        'ADD_BOT_ITEMS',
        undefined,
        gameData
      );

      wsManager.sendMessage(context.senderId, message.messageId, {
        action: decision.action,
        reason: decision.reason,
        message: decision.message,
        data: decision.data
      });
    },

    validate_and_accept: async (message: any, context: EventHandlerContext) => {
      const { tradeId, userId, botId, actualItems, gameData } = message;
      
      const decision = await tradingDecisionService.makeTradingDecision(
        tradeId,
        userId,
        botId,
        'VALIDATE_AND_ACCEPT',
        { actualItems },
        gameData
      );

      wsManager.sendMessage(context.senderId, message.messageId, {
        action: decision.action,
        reason: decision.reason,
        message: decision.message,
        data: decision.data
      });
    },

    cancel_trade: async (message: any, context: EventHandlerContext) => {
      const { tradeId, userId, reason } = message;
      
      const decision = await tradingDecisionService.makeTradingDecision(
        tradeId,
        userId,
        context.senderId, // botId
        'CANCEL_TRADE',
        { reason }
      );

      wsManager.sendMessage(context.senderId, message.messageId, {
        action: decision.action,
        reason: decision.reason,
        message: decision.message,
        data: decision.data
      });
    },

    // Validation events
    validate_user_eligibility: async (message: any, context: EventHandlerContext) => {
      const { userId, gameData } = message;
      
      const validation = await tradingDecisionService.validateUserEligibility(userId, gameData);

      wsManager.sendMessage(context.senderId, message.messageId, {
        canTrade: validation.canTrade,
        reason: validation.reason,
        level: validation.level,
        prestige: validation.prestige
      });
    },

    validate_bot_inventory: async (message: any, context: EventHandlerContext) => {
      const { tradeId, botId, gameData } = message;
      
      const validation = await tradingDecisionService.validateBotInventory(tradeId, botId, gameData);

      wsManager.sendMessage(context.senderId, message.messageId, {
        isValid: validation.isValid,
        reason: validation.reason,
        missingItems: validation.missingItems
      });
    },

    validate_user_inventory: async (message: any, context: EventHandlerContext) => {
      const { tradeId, userId, gameData } = message;
      
      const validation = await tradingDecisionService.validateUserInventory(tradeId, userId, gameData);

      wsManager.sendMessage(context.senderId, message.messageId, {
        isValid: validation.isValid,
        reason: validation.reason,
        missingItems: validation.missingItems
      });
    },

    validate_trade_items: async (message: any, context: EventHandlerContext) => {
      const { tradeId, actualItems, expectedItems } = message;
      
      const validation = await tradingDecisionService.validateTradeItems(
        tradeId,
        actualItems || [],
        expectedItems
      );

      wsManager.sendMessage(context.senderId, message.messageId, {
        isValid: validation.isValid,
        reason: validation.reason,
        missingItems: validation.missingItems,
        extraItems: validation.extraItems
      });
    },

    check_trade_fraud: async (message: any, context: EventHandlerContext) => {
      const { tradeId, userId } = message;
      
      const fraudCheck = await tradingDecisionService.checkTradeFraud(tradeId, userId);

      wsManager.sendMessage(context.senderId, message.messageId, {
        isFraud: fraudCheck.isFraud,
        reason: fraudCheck.reason
      });
    }
  }
}; 