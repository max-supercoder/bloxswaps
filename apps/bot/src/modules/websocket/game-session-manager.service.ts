import type { Bot } from "@bloxswaps/database";
import { Injectable, Logger } from "@nestjs/common";
import type { MessageType } from "../../constants/messaging.constants";
import { MessagingService } from "../bot/messaging.service";
import type { GameData, TradeItem } from "./schemas";
import {
  createBotActionRequest,
  generateMessageId,
} from "./utils/communication";
import type {
  BotAction,
  BotActionResponse,
  TradeState,
} from "./websocket.types";
import { WebSocketManagerService } from "./websocket-manager.service";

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

/**
 * Game Session Manager
 * Manages the state and actions of bots during game sessions
 */
@Injectable()
export class GameSessionManagerService {
  private readonly logger = new Logger(GameSessionManagerService.name);
  private botStates: Map<string, BotState> = new Map();
  private readonly LOADING_TIMEOUT_MS = 45000;

  constructor(
    private readonly wsManager: WebSocketManagerService,
    private readonly messagingService: MessagingService,
  ) {}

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

  async sendBotAction(
    botId: string,
    action: BotAction,
    data?: Record<string, unknown>,
    timeoutMs = 30000,
  ): Promise<unknown> {
    // Create bot action request and send directly via WebSocket manager
    const messageId = generateMessageId();
    const request = createBotActionRequest(action, botId, data);

    // Send directly via WebSocket manager
    const response = await this.wsManager.sendMessage(
      botId,
      request as unknown as Record<string, unknown>,
      { messageId, timeoutMs },
    );
    return response;
  }

  async sendStateUpdate(
    botId: string,
    updates: {
      shouldAcceptRequests?: boolean;
      autoAcceptEnabled?: boolean;
      currentBotTradeId?: number | null;
    },
  ): Promise<void> {
    try {
      await this.wsManager.sendMessage(botId, {
        type: "bot_state_update",
        ...updates,
      });
    } catch (error) {
      this.logger.error(`Failed to send state update to bot ${botId}:`, error);
    }
  }

  /**
   * Update bot state and notify bot of changes
   */
  updateBotStateAndNotify(botId: string, updates: Partial<BotState>): void {
    this.updateBotState(botId, updates);

    const state = this.getBotState(botId);
    if (state) {
      const shouldAccept = this.shouldBotAcceptRequests(botId);

      this.sendStateUpdate(botId, {
        shouldAcceptRequests: shouldAccept,
        autoAcceptEnabled: state.autoAcceptEnabled,
        currentBotTradeId: state.currentTrade?.tradeId ?? null,
      }).catch((err) => this.logger.error("Failed to send state update", err));
    }
  }

  private async executeBotAction<T extends BotActionResponse>(
    botId: string,
    action: BotAction,
    data?: Record<string, unknown>,
    timeoutMs?: number,
  ): Promise<T> {
    try {
      const response = await this.sendBotAction(botId, action, data, timeoutMs);
      return response as T;
    } catch (error) {
      this.logger.error(
        `Failed to execute bot action ${action} for bot ${botId}:`,
        error,
      );
      throw error;
    }
  }

  // Async method for getting user inventory
  async getUserInventory(
    botId: string,
    playerName: string,
  ): Promise<BotActionResponse<"get_user_inventory">> {
    return this.executeBotAction<BotActionResponse<"get_user_inventory">>(
      botId,
      "get_user_inventory",
      { playerName },
      this.LOADING_TIMEOUT_MS, // Increased timeout to 45 seconds to account for player loading wait
    );
  }

  async acceptTrade(botId: string): Promise<BotActionResponse<"accept_trade">> {
    return this.executeBotAction<BotActionResponse<"accept_trade">>(
      botId,
      "accept_trade",
    );
  }

  async declineTrade(
    botId: string,
  ): Promise<BotActionResponse<"decline_trade">> {
    return this.executeBotAction<BotActionResponse<"decline_trade">>(
      botId,
      "decline_trade",
    );
  }

  async completeTrade(
    botId: string,
  ): Promise<BotActionResponse<"complete_trade">> {
    return this.executeBotAction<BotActionResponse<"complete_trade">>(
      botId,
      "complete_trade",
    );
  }

  async cancelTrade(botId: string): Promise<BotActionResponse<"cancel_trade">> {
    return this.executeBotAction<BotActionResponse<"cancel_trade">>(
      botId,
      "cancel_trade",
    );
  }

  async addItemsToTrade(botId: string, items: TradeItem[]) {
    return this.executeBotAction<BotActionResponse<"add_items_to_trade">>(
      botId,
      "add_items_to_trade",
      { items } as unknown as Record<string, unknown>,
    );
  }

  async sendUserMessage(
    botId: string,
    messageType: MessageType,
    playerName: string,
    extraData?: string,
  ) {
    try {
      const message = this.messagingService.generateMessage(
        messageType,
        playerName,
        extraData,
      );

      return this.executeBotAction<BotActionResponse<"send_user_message">>(
        botId,
        "send_user_message",
        {
          message,
          playerName,
        },
      );
    } catch (error) {
      this.logger.error(`Failed to generate message for bot ${botId}:`, error);
      throw error;
    }
  }

  async sendTradeRequest(
    botId: string,
    playerName: string,
  ): Promise<BotActionResponse<"send_trade_request">> {
    return this.executeBotAction<BotActionResponse<"send_trade_request">>(
      botId,
      "send_trade_request",
      { playerName },
    );
  }

  async getAllLobbyPlayers(botId: Bot["id"]) {
    return (
      (
        await this.executeBotAction<BotActionResponse<"get_all_players">>(
          botId,
          "get_all_players",
        )
      ).data?.players || []
    );
  }
}
