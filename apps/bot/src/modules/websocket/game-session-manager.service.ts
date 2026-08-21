import { setTimeout as delay } from "node:timers/promises";
import type { MessageType } from "@bloxswaps/common";
import type { Bot, BotTrade, BotTransfer, User } from "@bloxswaps/database";
import { Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import {
  BOT_READ_MAX_ATTEMPTS,
  BOT_READ_RETRY_DELAY_MS,
  TRADE_ACTION_TIMEOUT_MS,
} from "../../constants/bot.constants";
import { SETTLEMENT_REPLAY_DELETE_TIMEOUT_MS } from "../../constants/trade.constants";
import { MessagingService } from "../bot/messaging.service";
import { HandoverRegistryService } from "../handover/handover-registry.service";
import { RobloxBlockQueueService } from "../roblox/roblox-block-queue.service";
import type { BotStateNotifier } from "./bot-state-publisher.service";
import type { GameData, SettlementEntryRef, TradeItem } from "./schemas";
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
  botId: Bot["id"];
  isConnected: boolean;
  isAuthenticated: boolean;
  currentTrade: TradeState | null;
  lastActivity: number;
  gameData: GameData | null;
}

export interface TradeHistoryEntry {
  event: string;
  ts: number;
  meta?: Record<string, unknown>;
}

const MAX_TRADE_HISTORY = 20;

/**
 * Game Session Manager
 * Manages the state and actions of bots during game sessions
 */
@Injectable()
export class GameSessionManagerService implements OnModuleInit {
  private readonly logger = new Logger(GameSessionManagerService.name);
  private botStates: Map<Bot["id"], BotState> = new Map();
  private tradeHistory: Map<Bot["id"], TradeHistoryEntry[]> = new Map();
  private readonly LOADING_TIMEOUT_MS = 45000;

  // Handed over by BotStatePublisherService at init — it reads this service, so injecting it here
  // would be circular. Every call is fire-and-forget, so an unset notifier is a silent no-op.
  private botStateNotifier: BotStateNotifier | null = null;

  constructor(
    private readonly wsManager: WebSocketManagerService,
    private readonly messagingService: MessagingService,
    private readonly robloxBlockQueueService: RobloxBlockQueueService,
    private readonly handoverRegistry: HandoverRegistryService,
  ) {}

  onModuleInit(): void {
    this.robloxBlockQueueService.setGameSessionManager(this);
  }

  setBotStateNotifier(notifier: BotStateNotifier): void {
    this.botStateNotifier = notifier;
  }

  recordTradeEvent(
    botId: Bot["id"],
    event: string,
    meta?: Record<string, unknown>,
  ): void {
    let history = this.tradeHistory.get(botId);
    if (!history) {
      history = [];
      this.tradeHistory.set(botId, history);
    }
    history.push({ event, ts: Date.now(), meta });
    if (history.length > MAX_TRADE_HISTORY) history.shift();
  }

  getTradeHistory(botId: Bot["id"]): TradeHistoryEntry[] {
    return this.tradeHistory.get(botId) ?? [];
  }

  formatTradeHistory(botId: Bot["id"]): string {
    const history = this.getTradeHistory(botId);
    if (history.length === 0) return "No trade history";
    return history
      .map((e) => {
        const at = new Date(e.ts).toISOString();
        const metaStr = e.meta ? ` ${JSON.stringify(e.meta)}` : "";
        return `${at} ${e.event}${metaStr}`;
      })
      .join("\n");
  }

  getBotState(botId: Bot["id"]): BotState | null {
    return this.botStates.get(botId) || null;
  }

  createBotState(botId: Bot["id"]): BotState {
    const state: BotState = {
      botId,
      isConnected: true,
      isAuthenticated: true,
      currentTrade: null,
      lastActivity: Date.now(),
      gameData: null,
    };
    this.botStates.set(botId, state);
    return state;
  }

  updateBotState(botId: Bot["id"], updates: Partial<BotState>): void {
    const state = this.getBotState(botId);
    if (state) {
      Object.assign(state, updates);
      state.lastActivity = Date.now();
    }
  }

  setBotTrade(botId: Bot["id"], tradeState: TradeState): void {
    this.recordTradeEvent(botId, "setBotTrade", {
      tradeId: tradeState.tradeId,
      user: tradeState.robloxUsername,
      cancellationReason: tradeState.cancellationReason,
    });
    const stamped: TradeState = {
      ...tradeState,
      startedAt: tradeState.startedAt ?? Date.now(),
    };
    this.updateBotStateAndNotify(botId, { currentTrade: stamped });
    this.botStateNotifier?.publish(botId);
  }

  clearBotTrade(botId: Bot["id"], expectedTradeId?: BotTrade["id"]): void {
    const current = this.getBotState(botId)?.currentTrade;
    if (expectedTradeId != null && current?.tradeId !== expectedTradeId) return;

    this.recordTradeEvent(
      botId,
      "clearBotTrade",
      current
        ? { tradeId: current.tradeId, user: current.robloxUsername }
        : undefined,
    );
    this.updateBotStateAndNotify(botId, { currentTrade: null });
    this.botStateNotifier?.publish(botId);
  }

  async sendBotAction(
    botId: Bot["id"],
    action: BotAction,
    data?: Record<string, unknown>,
    timeoutMs = TRADE_ACTION_TIMEOUT_MS,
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

  // Both legs always go on the wire. JSONDecode turns an absent key into nil exactly like a null,
  // so omitting one silently clears whichever leg the bot is actually holding.
  async sendStateUpdate(
    botId: Bot["id"],
    updates: {
      currentBotTradeId?: BotTrade["id"] | null;
      currentTransferId?: BotTransfer["id"] | null;
    },
  ): Promise<void> {
    const state = {
      currentBotTradeId: updates.currentBotTradeId ?? null,
      currentTransferId: updates.currentTransferId ?? null,
    };
    try {
      this.recordTradeEvent(botId, "sendStateUpdate", state);
      await this.wsManager.sendMessage(botId, {
        type: "bot_state_update",
        ...state,
      });
    } catch (error) {
      this.logger.error(`Failed to send state update to bot ${botId}:`, error);
    }
  }

  /**
   * Update bot state and notify bot of changes
   */
  updateBotStateAndNotify(botId: Bot["id"], updates: Partial<BotState>): void {
    this.updateBotState(botId, updates);

    const state = this.getBotState(botId);
    if (state) {
      this.sendStateUpdate(botId, {
        currentBotTradeId: state.currentTrade?.tradeId ?? null,
        currentTransferId:
          this.handoverRegistry.getByBot(botId)?.transferId ?? null,
      }).catch((err) => this.logger.error("Failed to send state update", err));
    }
  }

  private async executeBotAction<T extends BotActionResponse>(
    botId: Bot["id"],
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

  /**
   * Run an idempotent read, retrying a slow emulator instead of failing the caller on the first
   * timeout. Reads only — mutating actions (accept/decline/add_items) carry no idempotency key, so
   * re-firing one could double-apply it in-game.
   */
  private async executeBotRead<T extends BotActionResponse>(
    botId: Bot["id"],
    action: BotAction,
    data?: Record<string, unknown>,
  ): Promise<T> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.executeBotAction<T>(botId, action, data);
      } catch (error) {
        if (attempt === BOT_READ_MAX_ATTEMPTS) throw error;
        this.logger.warn(
          `Bot read ${action} for bot ${botId} failed (attempt ${attempt}/${BOT_READ_MAX_ATTEMPTS}), retrying`,
        );
        await delay(BOT_READ_RETRY_DELAY_MS * attempt);
      }
    }
  }

  // Async method for getting user inventory
  async getUserInventory(
    botId: Bot["id"],
    playerName: User["robloxUsername"],
  ): Promise<BotActionResponse<"get_user_inventory">> {
    return this.executeBotAction<BotActionResponse<"get_user_inventory">>(
      botId,
      "get_user_inventory",
      { playerName },
      this.LOADING_TIMEOUT_MS, // Increased timeout to 45 seconds to account for player loading wait
    );
  }

  // Fire-and-forget: awaiting the ack stalled the per-bot queue, holding trade_completed behind the accept.
  async acceptTrade(botId: Bot["id"]): Promise<void> {
    await this.wsManager.sendMessage(
      botId,
      createBotActionRequest("accept_trade", botId) as unknown as Record<
        string,
        unknown
      >,
    );
  }

  async declineTrade(
    botId: Bot["id"],
    targetUserId?: User["robloxUserId"],
  ): Promise<BotActionResponse<"decline_trade">> {
    return this.executeBotAction<BotActionResponse<"decline_trade">>(
      botId,
      "decline_trade",
      targetUserId ? { targetUserId: Number(targetUserId) } : undefined,
    );
  }

  async completeTrade(
    botId: Bot["id"],
  ): Promise<BotActionResponse<"complete_trade">> {
    return this.executeBotAction<BotActionResponse<"complete_trade">>(
      botId,
      "complete_trade",
    );
  }

  async cancelTrade(
    botId: Bot["id"],
  ): Promise<BotActionResponse<"cancel_trade">> {
    return this.executeBotAction<BotActionResponse<"cancel_trade">>(
      botId,
      "cancel_trade",
    );
  }

  async addItemsToTrade(botId: Bot["id"], items: TradeItem[]) {
    return this.executeBotAction<BotActionResponse<"add_items_to_trade">>(
      botId,
      "add_items_to_trade",
      { items } as unknown as Record<string, unknown>,
    );
  }

  // Fire-and-forget: awaiting the ack stalled the per-bot queue. Keep the envelope — Lua routes on type=="bot_action".
  async sendUserMessage(
    botId: Bot["id"],
    messageType: MessageType,
    playerName: User["robloxUsername"],
    extraData?: string,
  ): Promise<void> {
    let message: string;
    try {
      message = this.messagingService.generateMessage(
        messageType,
        playerName,
        extraData,
      );
    } catch (error) {
      this.logger.error(`Failed to generate message for bot ${botId}:`, error);
      throw error;
    }

    await this.wsManager.sendMessage(
      botId,
      createBotActionRequest("send_user_message", botId, {
        message,
        playerName,
      }) as unknown as Record<string, unknown>,
    );
  }

  // Fire-and-forget: caller discards the result and awaiting the ack logged 589 timeouts in prod.
  async sendTradeRequest(
    botId: Bot["id"],
    playerName: User["robloxUsername"],
  ): Promise<void> {
    await this.wsManager.sendMessage(
      botId,
      createBotActionRequest("send_trade_request", botId, {
        playerName,
      }) as unknown as Record<string, unknown>,
    );
  }

  async getBotInventoryQuantities(
    botId: Bot["id"],
    items: Array<Pick<TradeItem, "name" | "category">>,
  ): Promise<BotActionResponse<"get_inventory_quantities">> {
    return this.executeBotRead<BotActionResponse<"get_inventory_quantities">>(
      botId,
      "get_inventory_quantities",
      { items },
    );
  }

  // Mutation, so it rides executeBotAction — but deleteEntry is idempotent on the Lua side.
  // The ref carries the kind because journal files for the two are separate namespaces on disk:
  // BotTrade and BotTransfer ids are both autoincrement ints and would otherwise collide.
  async deleteSettlementJournal(
    botId: Bot["id"],
    entry: SettlementEntryRef,
  ): Promise<void> {
    const response = await this.executeBotAction<
      BotActionResponse<"delete_settlement">
    >(botId, "delete_settlement", entry, SETTLEMENT_REPLAY_DELETE_TIMEOUT_MS);

    if (!response.success)
      throw new Error(
        `Failed to delete ${entry.kind} settlement journal on bot ${botId}: ${response.error ?? "unknown error"}`,
      );
  }

  async getAllLobbyPlayers(botId: Bot["id"]) {
    const { data } = await this.executeBotRead<
      BotActionResponse<"get_all_players">
    >(botId, "get_all_players");

    // get_all_players isn't zod-validated (BotActionResponse.data is z.record(z.unknown())), and
    // Lua encodes an empty array as {} — so the roster is not guaranteed to be one.
    const players = data?.players;
    if (!Array.isArray(players)) {
      if (players != null)
        this.logger.warn("Discarded malformed lobby roster", { botId });
      return [];
    }

    // userId is likewise a cast rather than a guarantee. Drop rows we can't identify — skipping a
    // player costs them a trade prompt, whereas mis-identifying one wrongly blocks a real user.
    // A roblox id is a positive integer, so 0/negative/fractional are as unusable as undefined:
    // they'd miss the lookup and the player would read as "no account", which is the block path.
    const identifiable = players.filter(
      (player) =>
        player != null &&
        Number.isSafeInteger(player.userId) &&
        player.userId > 0,
    );
    if (identifiable.length !== players.length)
      this.logger.warn("Dropped lobby players with no usable userId", {
        botId,
        dropped: players.length - identifiable.length,
      });

    return identifiable;
  }
}
