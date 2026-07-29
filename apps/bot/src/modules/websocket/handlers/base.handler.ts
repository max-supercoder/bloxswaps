import {
  actionableLegs,
  depositCancelCascades,
  isDepositLeg,
} from "@bloxswaps/common";
import type {
  Bot,
  BotTrade,
  Prisma,
  TradeItem as PrismaTradeItem,
  Trade,
  TradeCancelReason,
  TradeRole,
  User,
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
      cancelTradeId: Trade["id"];
      cancelReason: TradeCancelReason;
      targetUserId?: User["robloxUserId"];
    }
  | {
      cancelTradeId?: never;
      cancelReason?: never;
      targetUserId?: User["robloxUserId"];
    };

export abstract class BaseEventHandler<
  TMessage extends WebSocketMessage = WebSocketMessage,
> {
  protected readonly logger = new Logger(this.constructor.name);
  protected readonly formatTradeItems = formatTradeItemsForLog;
  private static readonly pendingInventoryFetches = new Set<User["id"]>();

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

  // Two identities, deliberately: the DB write keys on userId, but the in-game inventory read
  // has to address the player by their live name — Lua resolves players by name only.
  public async fetchAndUpdateUserInventory(
    botId: Bot["id"],
    userId: User["id"],
    robloxUsername: User["robloxUsername"],
  ) {
    if (BaseEventHandler.pendingInventoryFetches.has(userId)) return;
    BaseEventHandler.pendingInventoryFetches.add(userId);

    return this.ctx.gameSessionManager
      .getUserInventory(botId, robloxUsername)
      .then((inventoryResponse) => {
        if (inventoryResponse.success && inventoryResponse.data?.items) {
          return this.ctx.inventoryService.updateUserInventory(
            userId,
            inventoryResponse.data.items,
          );
        }
      })
      .catch((error: unknown) => {
        this.log("error", "Failed to fetch and update user inventory", {
          botId,
          userId,
          robloxUsername,
          error,
        });
      })
      .finally(() => {
        BaseEventHandler.pendingInventoryFetches.delete(userId);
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

  protected async getPlayerTradeStatus(robloxUserId: User["robloxUserId"]) {
    const user = await this.ctx.userService.getUser(robloxUserId);

    // Most lobby players never signed up — skip both reads entirely for them. Kept as one
    // expression rather than an early return so the result stays a single object shape.
    const [userTrade, recentRequestId] = user
      ? await Promise.all([
          this.ctx.tradeService.getUserTrade(user.id),
          this.ctx.inventoryService.recentInventoryRequest(user.id),
        ])
      : [null, undefined];

    return { user, userTrade, recentRequestId };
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
    const remainingLegs = actionableLegs(parentTrade.botTrades);

    this.log("info", "Remaining actionable legs", {
      remainingBotIds: remainingLegs.map((leg) => leg.botId),
    });

    const username =
      parentTrade.user.robloxUsername ?? parentTrade.user.robloxDisplayName;

    if (remainingLegs.length > 0) {
      const remainingBots = await this.ctx.prisma.bot.findMany({
        where: { id: { in: remainingLegs.map((leg) => leg.botId) } },
      });
      const names = remainingBots.map((bot) => bot.name).join(", ");
      await this.ctx.gameSessionManager.sendUserMessage(
        botId,
        MESSAGE_TYPES.CHAT_MESSAGE,
        username,
        `You can now trade with ${names} in any order.`,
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
    botId: Bot["id"],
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

  // Reject a leg: decline in-game, then cancel just it — cascading to the whole trade only when the
  // leg is missing or it's the deposit leg whose credit funds the remaining withdrawals.
  protected async rejectLeg(
    botId: Bot["id"],
    trade: Pick<Trade, "id" | "appItemsValue"> & {
      user: Pick<User, "siteBalance">;
    },
    leg:
      | (Pick<BotTrade, "id"> & { items: Pick<PrismaTradeItem, "tradeRole">[] })
      | undefined,
    cancelReason: TradeCancelReason,
    targetUserId?: User["robloxUserId"],
  ): Promise<void> {
    if (
      !leg ||
      (isDepositLeg(leg) &&
        depositCancelCascades(trade.user.siteBalance, trade.appItemsValue))
    ) {
      await this.rejectTrade(botId, {
        cancelTradeId: trade.id,
        cancelReason,
        targetUserId,
      });
      return;
    }

    await this.rejectTrade(botId, { targetUserId });
    await this.ctx.tradeService.cancelLeg(leg.id, cancelReason);
  }

  protected buildLogContext(params: {
    message?: WebSocketMessage;
    tradeState?: TradeState | null;
    extra?: Record<string, unknown>;
  }): Record<string, unknown> {
    const context = mergeLogContext(
      params.message ? buildMessageLogContext(params.message) : undefined,
      buildTradeStateLogContext(params.tradeState),
      params.extra,
    );
    // Canonical single field so a log query filters one key, not an OR across aliases. Trade-state
    // wins over the message alias — it's the authoritative current state.
    const botTradeId = context.currentBotTradeId ?? context.messageBotTradeId;
    if (botTradeId !== undefined) context.botTradeId = botTradeId;
    const robloxUserId = context.tradeRobloxUserId ?? context.eventRobloxUserId;
    if (robloxUserId !== undefined) context.robloxUserId = robloxUserId;
    return context;
  }

  protected log(
    level: "info" | "warn" | "error",
    message: string,
    data?: Record<string, unknown>,
  ): void {
    // One object per call so BotLogger flattens `data` (botTradeId, robloxUserId…) to top-level
    // JSON fields; `event` replaces the old `[PREFIX]` string as a queryable field. Spread `data` first
    // so a stray data key can't shadow the canonical `message`/`event`.
    const payload = { ...data, message, event: this.eventName };

    if (level === "info") this.logger.log(payload);
    else if (level === "warn") this.logger.warn(payload);
    else this.logger.error(payload);
  }
}
