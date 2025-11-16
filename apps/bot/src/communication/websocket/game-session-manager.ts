import { botManager } from "../../bot-management/core/bot.manager.js";
import { MessageType } from "../../constants/messaging.constants.js";
import { wsManager } from "./classes/websocket-manager.js";
import { GameData } from "./schemas/index.js";
import { BotAction, BotActionResponse, TradeState } from "./types.js";
import { createBotActionRequest, generateMessageId } from "./utils/communication.js";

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
    this.updateBotStateAndNotify(botId, { currentTrade: tradeState });
  }

  clearBotTrade(botId: string): void {
    this.updateBotStateAndNotify(botId, { currentTrade: null });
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
      const request = createBotActionRequest(action, botId, data);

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
    try {
      await wsManager.sendMessage(botId, {
        type: "bot_state_update",
        ...updates,
      });
      console.log(`[BOT_STATE] Sent state update to bot ${botId}:`, updates);
    } catch (error) {
      console.error(`[BOT_STATE] Failed to send state update to bot ${botId}:`, error);
    }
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
  async getUserInventory(
    botId: string,
    playerName: string,
  ): Promise<BotActionResponse<"get_user_inventory">> {
    return this.executeBotAction<BotActionResponse<"get_user_inventory">>(
      "get user inventory",
      botId,
      "get_user_inventory",
      { playerName },
      45000, // Increased timeout to 45 seconds to account for player loading wait
    );
  }

  // Async method for accepting trade
  async acceptTrade(botId: string): Promise<BotActionResponse<"accept_trade">> {
    return this.executeBotAction<BotActionResponse<"accept_trade">>(
      "accept trade",
      botId,
      "accept_trade",
    );
  }

  // Async method for declining trade
  async declineTrade(botId: string): Promise<BotActionResponse<"decline_trade">> {
    return this.executeBotAction<BotActionResponse<"decline_trade">>(
      "decline trade",
      botId,
      "decline_trade",
    );
  }

  // Async method for completing trade
  async completeTrade(botId: string): Promise<BotActionResponse<"complete_trade">> {
    return this.executeBotAction<BotActionResponse<"complete_trade">>(
      "complete trade",
      botId,
      "complete_trade",
    );
  }

  // Async method for canceling trade
  async cancelTrade(botId: string): Promise<BotActionResponse<"cancel_trade">> {
    return this.executeBotAction<BotActionResponse<"cancel_trade">>(
      "cancel trade",
      botId,
      "cancel_trade",
    );
  }

  // Async method for adding items to trade
  async addItemsToTrade(
    botId: string,
    items: any[],
  ): Promise<BotActionResponse<"add_items_to_trade">> {
    return this.executeBotAction<BotActionResponse<"add_items_to_trade">>(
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
  ): Promise<BotActionResponse<"send_user_message">> {
    try {
      const message = botManager.messaging.generateMessage(messageType, playerName, extraData);

      return this.executeBotAction<BotActionResponse<"send_user_message">>(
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
