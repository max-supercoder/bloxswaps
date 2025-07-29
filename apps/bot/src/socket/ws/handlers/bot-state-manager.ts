import { getBotManager } from '../../../bot-management/bot.manager.js';
import { MessageType } from '../../../constants/messaging.constants.js';
import { GameData } from '../schemas/index.js';
import { wsManager } from '../utils/websocket.utils.js';

// Bot State Management Types
export interface BotState {
  botId: string;
  isConnected: boolean;
  isAuthenticated: boolean;
  currentTrade: TradeState | null;
  lastActivity: number;
  autoAcceptEnabled: boolean;
  gameData: GameData | null;
}

export interface TradeState {
  tradeId: string;
  userId: string;
  username: string;
  status: 'PENDING' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED' | 'DECLINED';
  startTime: number;
  lastInteractionTime: number;
  botItemsAdded: boolean;
  userItems: GameTradeItem[];
  expectedItems: GameTradeItem[];
  gameData: GameData;
}

export interface GameTradeItem {
  name: string;
  quantity: number;
  category: string;
}

export type BotAction = 'accept_trade' | 'decline_trade' | 'add_items_to_trade' | 'remove_items_from_trade' | 'update_trade' | 'cancel_trade' | 'complete_trade' | 'send_user_message' | 'get_user_inventory';

export interface BotActionMessage {
  action: BotAction;
  data?: any;
  targetBotId: string;
}

// Bot State Manager
export class BotStateManager {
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

    // Send to specific bot
    wsManager.sendMessage(botId, '', {
      type: 'bot_action',
      ...actionMessage,
    });
  }

  /**
   * Send a message to a user using the messaging service
   * @param botId - The bot ID to send the message from
   * @param messageType - The type of message to send
   * @param playerName - The player name to send the message to
   * @param extraData - Optional extra data for the message
   */
  sendUserMessage(botId: string, messageType: MessageType, playerName: string, extraData?: string): void {
    try {
      const botManager = getBotManager();
      const message = botManager.messaging.generateMessage(messageType, playerName, extraData);
      
      this.sendBotAction(botId, 'send_user_message', {
        message,
        playerName,
      });
    } catch (error) {
      console.error(`Failed to generate message for bot ${botId}:`, error);
    }
  }
}

export const botStateManager = new BotStateManager(); 