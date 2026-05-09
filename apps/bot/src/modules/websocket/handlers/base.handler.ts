import {
  type Bot,
  BotTradeStatus,
  type Prisma,
  type TradeCancelReason,
  type TradeRole,
} from "@bloxswaps/database";
import { Logger } from "@nestjs/common";
import type { BotWebSocket } from "../../../common/types/connection.types";
import { BLOCK_WARN_MESSAGE } from "../../../constants/bot.constants";
import { MESSAGE_TYPES } from "../../../constants/messaging.constants";
import type { EventType, TradeItem, WebSocketMessage } from "../schemas";
import {
  buildMessageLogContext,
  buildTradeStateLogContext,
  formatTradeItems as formatTradeItemsForLog,
  mergeLogContext,
} from "../utils/trade-logging";
import type { TradeState } from "../websocket.types";
import type { HandlerContext } from "./handler-context.service";

type RejectTradeOptions =
  | {
      cancelTradeId: string;
      cancelReason: TradeCancelReason;
      targetUserId?: string;
    }
  | { cancelTradeId?: never; cancelReason?: never; targetUserId?: string };

export abstract class BaseEventHandler<
  TMessage extends WebSocketMessage = WebSocketMessage,
> {
  protected readonly logger = new Logger(this.constructor.name);
  protected readonly formatTradeItems = formatTradeItemsForLog;
  private static readonly pendingInventoryFetches = new Set<string>();

  protected toTradeItems(
    items: ReadonlyArray<
      Prisma.TradeItemGetPayload<{ include: { itemDetails: true } }>
    >,
    role?: TradeRole,
  ): TradeItem[] {
    const filtered = role
      ? items.filter((item) => item.tradeRole === role)
      : items;
    return filtered.map((item) => ({
      name: item.itemDetails.inGameName,
      quantity: item.quantity,
      category: item.itemDetails.type,
    }));
  }

  abstract readonly eventName: EventType;

  constructor(protected readonly ctx: HandlerContext) {}

  public async fetchAndUpdateUserInventory(botId: string, username: string) {
    if (BaseEventHandler.pendingInventoryFetches.has(username)) return;
    BaseEventHandler.pendingInventoryFetches.add(username);

    return this.ctx.gameSessionManager
      .getUserInventory(botId, username)
      .then((inventoryResponse) => {
        if (inventoryResponse.success && inventoryResponse.data?.items) {
          return this.ctx.inventoryService.updateUserInventory(
            username,
            inventoryResponse.data.items,
          );
        }
      })
      .catch((error: unknown) => {
        this.log("error", "Failed to fetch and update user inventory", {
          botId,
          username,
          error,
        });
      })
      .finally(() => {
        BaseEventHandler.pendingInventoryFetches.delete(username);
      });
  }

  public async updateBotInventory(bot: Bot): Promise<void> {
    const inventoryResponse =
      await this.ctx.gameSessionManager.getUserInventory(bot.id, bot.name);

    if (!inventoryResponse.success) {
      throw new Error(
        inventoryResponse.error || "Failed to fetch bot inventory from game",
      );
    }

    if (!inventoryResponse.data?.items) {
      throw new Error("Bot inventory response did not include items");
    }

    await this.ctx.inventoryService.syncBotInventory({
      id: bot.id,
      name: bot.name,
      items: inventoryResponse.data.items,
      game: "MM2",
    });
  }

  protected async getPlayerTradeStatus(username: string) {
    const [userTrade, recentRequestId] = await Promise.all([
      this.ctx.tradeService.getUserTrade(username),
      this.ctx.inventoryService
        .recentInventoryRequest(username)
        .then((r) => r.recentRequestId),
    ]);
    return { userTrade, recentRequestId };
  }

  abstract handle(message: TMessage, ctx?: BotWebSocket): Promise<void>;

  async validate(_message: TMessage): Promise<boolean> {
    return true;
  }

  protected async informIfMoreTrades(
    tradeState: TradeState,
    botId: Bot["id"],
  ): Promise<void> {
    const updatedTrade = await this.ctx.tradeService.getBotTradeById(
      tradeState.tradeId,
    );
    if (!updatedTrade) {
      this.log("error", "Missing updated trade", {
        botId,
        tradeId: tradeState.tradeId,
      });
      return;
    }
    const parentTrade = await this.ctx.tradeService.getTradeById(
      updatedTrade.tradeId,
    );
    if (!parentTrade) {
      this.log("error", "Missing parent trade", {
        botId,
        tradeId: updatedTrade.tradeId,
      });
      return;
    }
    const nextPending = parentTrade.botTrades.find(
      (bt) =>
        bt.executionOrder === updatedTrade.executionOrder + 1 &&
        bt.status === BotTradeStatus.IN_PROGRESS,
    );

    this.log("info", "Next pending bot", { nextPending });

    const username =
      parentTrade.user.robloxUsername ?? parentTrade.user.robloxDisplayName;

    if (nextPending) {
      const nextBot = await this.ctx.prisma.bot.findUnique({
        where: { id: nextPending.botId },
      });
      const nextBotName = nextBot?.name || "the next bot";
      await this.ctx.gameSessionManager.sendUserMessage(
        botId,
        MESSAGE_TYPES.CHAT_MESSAGE,
        username,
        `The next trade is with ${nextBotName}. Please join that bot next. `,
      );
      this.ctx.socialService
        .sendFriendRequest(nextPending.botId, parentTrade.user.robloxUserId)
        .then(() =>
          this.ctx.gameSessionManager
            .sendUserMessage(
              botId,
              MESSAGE_TYPES.CHAT_MESSAGE,
              username,
              `${nextBotName} tried sending you a connection request`,
            )
            .catch((e: unknown) =>
              this.logger.error("Failed to send connection request message", e),
            ),
        )
        .catch((e: unknown) =>
          this.logger.error("Failed to send friend request", e),
        );
    } else {
      await this.ctx.gameSessionManager.sendUserMessage(
        botId,
        MESSAGE_TYPES.CHAT_MESSAGE,
        username,
        "The trade sequence is complete. Thank you for using BloxSwaps!",
      );
    }
    await this.ctx.gameSessionManager.sendUserMessage(
      botId,
      MESSAGE_TYPES.CHAT_MESSAGE,
      username,
      BLOCK_WARN_MESSAGE,
    );
  }

  protected async rejectTrade(
    botId: string,
    options: RejectTradeOptions = {},
  ): Promise<void> {
    // Fire-and-forget the Lua decline — don't block the queue for a 30s ack
    void this.ctx.gameSessionManager
      .declineTrade(botId, options.targetUserId)
      .then((result) => {
        if (!result.success)
          this.logger.warn(
            `declineTrade returned failure for bot ${botId}: ${result.error ?? "unknown"}`,
          );
      })
      .catch((e: unknown) =>
        this.logger.warn(
          `Fire-and-forget declineTrade failed for bot ${botId}`,
          e,
        ),
      );
    if ("cancelTradeId" in options && options.cancelTradeId)
      await this.ctx.tradeService.cancelEntireTrade(
        options.cancelTradeId,
        options.cancelReason,
      );
  }

  protected buildLogContext(params: {
    message?: WebSocketMessage;
    tradeState?: TradeState | null;
    extra?: Record<string, unknown>;
  }): Record<string, unknown> {
    return mergeLogContext(
      params.message ? buildMessageLogContext(params.message) : undefined,
      buildTradeStateLogContext(params.tradeState),
      params.extra,
    );
  }

  protected log(
    level: "info" | "warn" | "error",
    message: string,
    data?: Record<string, unknown>,
  ): void {
    const prefix = `[${this.eventName.toUpperCase()}]`;

    switch (level) {
      case "info":
        this.logger.log(`${prefix} ${message}`, data || "");
        break;
      case "warn":
        this.logger.warn(`${prefix} ${message}`, data || "");
        break;
      case "error":
        this.logger.error(`${prefix} ${message}`, data || "");
        break;
    }
  }
}
