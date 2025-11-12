import { z } from "zod";
import { getBotManager } from "../../bot-management/core/bot.manager.js";
import { MessageType } from "../../constants/messaging.constants.js";
import { ItemsMapSchema } from "../../schemas/shared/common.schema.js";
import { GameData } from "./schemas/index.js";
import { createBotActionRequest, generateMessageId } from "./utils/communication.js";
import { wsManager } from "./utils/websocket.utils.js";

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
  tradeId: number; // this no longer refers to the trade id, but the bot trade id
  userId: string;
  robloxUserId: string;
  robloxUsername: string;
  status: "PENDING" | "ACTIVE" | "COMPLETED" | "CANCELLED" | "DECLINED";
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

export const BOT_ACTIONS = {
  ACCEPT_TRADE: "accept_trade",
  DECLINE_TRADE: "decline_trade",
  ADD_ITEMS_TO_TRADE: "add_items_to_trade",
  REMOVE_ITEMS_FROM_TRADE: "remove_items_from_trade",
  UPDATE_TRADE: "update_trade",
  CANCEL_TRADE: "cancel_trade",
  COMPLETE_TRADE: "complete_trade",
  SEND_USER_MESSAGE: "send_user_message",
  GET_USER_INVENTORY: "get_user_inventory",
  UPDATE_ITEM_DETAILS: "update_item_details",
} as const;

export type BotAction = (typeof BOT_ACTIONS)[keyof typeof BOT_ACTIONS];

export interface BotActionMessage {
  action: BotAction;
  data?: any;
  targetBotId: string;
}

// Type-safe response interfaces for each bot action
export interface GetUserInventoryResponse {
  success: boolean;
  data?: {
    action: "get_user_inventory";
    items?: z.infer<typeof ItemsMapSchema>;
    playerName?: string;
    requestId?: string;
  };
  error?: string;
}

export interface AcceptTradeResponse {
  success: boolean;
  data?: {
    action: "accept_trade";
  };
  error?: string;
}

export interface DeclineTradeResponse {
  success: boolean;
  data?: {
    action: "decline_trade";
  };
  error?: string;
}

export interface CompleteTradeResponse {
  success: boolean;
  data?: {
    action: "complete_trade";
  };
  error?: string;
}

export interface CancelTradeResponse {
  success: boolean;
  data?: {
    action: "cancel_trade";
  };
  error?: string;
}

export interface AddItemsToTradeResponse {
  success: boolean;
  data?: {
    action: "add_items_to_trade";
    itemsAdded: number;
    itemsFailed: number;
    totalItems: number;
  };
  error?: string;
}

export interface SendUserMessageResponse {
  success: boolean;
  data?: {
    action: "send_user_message";
  };
  error?: string;
}

export interface UpdateItemDetailsResponse {
  success: boolean;
  data?: {
    action: "update_item_details";
  };
  error?: string;
}

// Union type for all possible bot action responses
export type BotActionResponse =
  | GetUserInventoryResponse
  | AcceptTradeResponse
  | DeclineTradeResponse
  | CompleteTradeResponse
  | CancelTradeResponse
  | AddItemsToTradeResponse
  | SendUserMessageResponse
  | UpdateItemDetailsResponse;

// Bot State Manager
export class GameSessionManager {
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

  // Modern async method using Resolvable system
  async sendBotAction(
    botId: string,
    action: BotAction,
    data?: any,
    timeoutMs = 30000,
  ): Promise<any> {
    // eslint-disable-next-line no-useless-catch
    try {
      // Create bot action request and send directly via WebSocket manager
      const messageId = generateMessageId();
      const request = createBotActionRequest(action, data);
      request.botId = botId;

      // Send directly via WebSocket manager
      const response = await wsManager.sendMessage(botId, request, { messageId, timeoutMs });
      return response;
    } catch (error) {
      throw error;
    }
  }

  /**
   * Send state update to bot
   */
  async sendStateUpdate(
    botId: string,
    updates: { shouldAcceptRequests?: boolean; autoAcceptEnabled?: boolean },
  ): Promise<void> {
    wsManager.sendMessage(botId, {
      type: "bot_state_update",
      ...updates,
    });

    console.log(`[BOT_STATE] Sent state update to bot ${botId}:`, updates);
  }

  /**
   * Update bot state and notify bot of changes
   */
  updateBotStateAndNotify(botId: string, updates: Partial<BotState>): void {
    // Update the state
    this.updateBotState(botId, updates);

    // Send state update to bot if it affects auto-accept behavior
    const state = this.getBotState(botId);
    if (state) {
      const shouldAccept = this.shouldBotAcceptRequests(botId);

      this.sendStateUpdate(botId, {
        shouldAcceptRequests: shouldAccept,
        autoAcceptEnabled: state.autoAcceptEnabled,
      });
    }
  }

  // Wrapper method to handle errors consistently for all bot actions
  private async executeBotAction<T extends BotActionResponse>(
    actionName: string,
    botId: string,
    action: BotAction,
    data?: any,
    timeoutMs?: number,
  ): Promise<T> {
    try {
      const response = await this.sendBotAction(botId, action, data, timeoutMs);
      return response as T;
    } catch (error) {
      console.error(`Failed to execute bot action ${actionName} for bot ${botId}:`, error);
      throw error;
    }
  }

  // Async method for getting user inventory
  async getUserInventory(botId: string, playerName: string): Promise<GetUserInventoryResponse> {
    return this.executeBotAction<GetUserInventoryResponse>(
      "get user inventory",
      botId,
      "get_user_inventory",
      { playerName },
      45000, // Increased timeout to 45 seconds to account for player loading wait
    );
  }

  // Async method for accepting trade
  async acceptTrade(botId: string): Promise<AcceptTradeResponse> {
    return this.executeBotAction<AcceptTradeResponse>("accept trade", botId, "accept_trade");
  }

  // Async method for declining trade
  async declineTrade(botId: string): Promise<DeclineTradeResponse> {
    return this.executeBotAction<DeclineTradeResponse>("decline trade", botId, "decline_trade");
  }

  // Async method for completing trade
  async completeTrade(botId: string): Promise<CompleteTradeResponse> {
    return this.executeBotAction<CompleteTradeResponse>("complete trade", botId, "complete_trade");
  }

  // Async method for canceling trade
  async cancelTrade(botId: string): Promise<CancelTradeResponse> {
    return this.executeBotAction<CancelTradeResponse>("cancel trade", botId, "cancel_trade");
  }

  // Async method for adding items to trade
  async addItemsToTrade(botId: string, items: any[]): Promise<AddItemsToTradeResponse> {
    return this.executeBotAction<AddItemsToTradeResponse>(
      "add items to trade",
      botId,
      "add_items_to_trade",
      { items },
    );
  }

  // Async method for sending user message
  async sendUserMessage(
    botId: string,
    messageType: MessageType,
    playerName: string,
    extraData?: string,
  ): Promise<SendUserMessageResponse> {
    try {
      const botManager = getBotManager();
      const message = botManager.messaging.generateMessage(messageType, playerName, extraData);

      return this.executeBotAction<SendUserMessageResponse>(
        "send user message",
        botId,
        "send_user_message",
        {
          message,
          playerName,
        },
      );
    } catch (error) {
      console.error(`Failed to generate message for bot ${botId}:`, error);
      throw error;
    }
  }
}

export const gameSessionManager = new GameSessionManager();
