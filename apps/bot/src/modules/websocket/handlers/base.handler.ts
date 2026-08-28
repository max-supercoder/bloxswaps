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
import {
  SETTLEMENT_READ_TIMEOUT_MS,
  USER_CLAIM_REFRESH_MS,
} from "../../../constants/bot.constants";
import { ItemsMapSchema } from "../../../schemas/shared/common.schema";
import type { EventType, TradeItem, WebSocketMessage } from "../schemas";
import {
  quantitiesFor,
  unexplainedLosses,
} from "../utils/inventory-verification";
import {
  buildMessageLogContext,
  buildTradeStateLogContext,
  formatTradeItems as formatTradeItemsForLog,
  mergeLogContext,
} from "../utils/trade-logging";
import type { TradeState } from "../websocket.types";
import type { HandlerContext } from "./handler-context.service";

type StockItem = NonNullable<TradeState["gameData"]["botInventory"]>[number];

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
  // Keyed by user, and holding the LATEST refresh asked for while one was in
  // flight. A Set could only answer "busy", and busy was answered by dropping
  // the newer request - which is the fresher truth. The bot is carried with it
  // because a queued refresh is not necessarily for the bot that started the
  // one in flight: legs of a multi-bot trade complete inside each other's read
  // window, and asking the wrong bot is a read that cannot succeed.
  private static readonly pendingInventoryFetches = new Map<
    User["id"],
    {
      next: { botId: Bot["id"]; robloxUsername: User["robloxUsername"] } | null;
    }
  >();

  /**
   * Who has a trade waiting on each bot, by name.
   *
   * A screen-reading bot cannot tell a window it should wait on from one it
   * should close on sight: nothing on screen says whether the player in front
   * of it has an approved trade. It was guessing with a timeout, which is
   * wrong in both directions - a stray window held the bot for 17 seconds and
   * blocked the leaderboard every later request is sent from, while shortening
   * the timeout risks cutting off a real trade whose leg is still in flight.
   *
   * The backend already knows: `getPlayerTradeStatus` resolves it on every
   * join. So it is told, and the agent stops guessing.
   */
  private static readonly expectedTraders = new Map<
    Bot["id"],
    Set<User["robloxUsername"]>
  >();

  /** Tell ``botId`` that this player's trade is real, so a window is worth waiting on. */
  protected expectTrader(
    botId: Bot["id"],
    robloxUsername: User["robloxUsername"],
  ): void {
    const names =
      BaseEventHandler.expectedTraders.get(botId) ??
      new Set<User["robloxUsername"]>();
    if (names.has(robloxUsername)) return;
    names.add(robloxUsername);
    BaseEventHandler.expectedTraders.set(botId, names);
    this.announceExpectedTraders(botId, names);
  }

  /**
   * Replace what ``botId`` is waiting on, and always tell it - including when
   * the answer is nobody.
   *
   * expectTrader only ever adds, and says nothing when the name is already
   * known, so a bot that has had no trader since the AGENT started was never
   * told anything at all. An agent with no list does not know a window is
   * unauthorised, so it falls back to holding every window open for its full
   * timeout, and one stranger can sit on the bot. The lobby check knows the
   * whole truth every cycle, so it sends the whole truth every cycle: that also
   * survives a restart on either side, which a change-only push cannot.
   */
  protected publishTraders(
    botId: Bot["id"],
    names: Set<User["robloxUsername"]>,
  ): void {
    if (names.size === 0) BaseEventHandler.expectedTraders.delete(botId);
    else BaseEventHandler.expectedTraders.set(botId, names);
    this.announceExpectedTraders(botId, names);
  }

  /** The trade is over, so a window from this player is no longer expected. */
  protected forgetTrader(
    botId: Bot["id"],
    robloxUsername: User["robloxUsername"],
  ): void {
    const names = BaseEventHandler.expectedTraders.get(botId);
    if (!names?.delete(robloxUsername)) return;
    if (names.size === 0) BaseEventHandler.expectedTraders.delete(botId);
    this.announceExpectedTraders(botId, names);
  }

  // Fire-and-forget: the agent falls back to its own timeout if this never
  // arrives, so a failed push must not fail the trade event carrying it.
  private announceExpectedTraders(
    botId: Bot["id"],
    names: Set<User["robloxUsername"]>,
  ): void {
    void this.ctx.gameSessionManager
      .sendStateUpdate(botId, { expectedTraders: [...names] })
      .catch((error: unknown) =>
        this.log("warn", "Could not send the expected traders", {
          botId,
          error: error instanceof Error ? error.message : String(error),
        }),
      );
  }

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
      displayName: item.itemDetails.displayName,
      rarity: item.itemDetails.rarity,
      chroma: item.itemDetails.chroma,
      itemDetailsId: item.itemDetails.id,
      image: item.itemDetails.image ?? undefined,
    }));
  }

  /** ``toTradeItems`` plus the on-screen lookalikes of each item. */
  protected async withLookalikes(items: TradeItem[]): Promise<TradeItem[]> {
    const lookalikes = this.ctx.lookalikes;
    if (!lookalikes) return items;
    return Promise.all(
      items.map(async (item) => ({
        ...item,
        lookalikes: item.itemDetailsId
          ? await lookalikes.siblingsOf(item.itemDetailsId)
          : undefined,
      })),
    );
  }

  abstract readonly eventName: EventType;

  constructor(protected readonly ctx: HandlerContext) {}

  // Two identities, deliberately: the DB write keys on userId, but the in-game inventory read
  // has to address the player by their live name — Lua resolves players by name only.
  /**
   * A player's inventory, asked of the bot and then of its lobby owner.
   *
   * A screen-reading bot cannot answer get_user_inventory at all - nothing on
   * screen gives an item's type - so without the fallback every read for a user
   * standing in an agent bot's lobby fails, and their site inventory silently
   * stops tracking what they actually hold.
   */
  protected async readUserInventory(
    botId: Bot["id"],
    robloxUsername: User["robloxUsername"],
  ) {
    // The LOBBY OWNER reads inventories, not the bot that ran the trade.
    //
    // Reading a player's inventory is an executor action and a screen-reading
    // bot cannot perform it - the panel shows an item's display name but never
    // its type, and inventory resolves on (inGameName, type). Asking the trade
    // bot first therefore always failed for an agent bot, and failed slowly:
    // the action has a 45s budget, so every post-trade refresh burned that
    // before it even reached the bot that could answer.
    const owner = await this.ctx.botService.getLobbyOwnerFor(botId);
    if (owner) {
      const read = await this.ctx.gameSessionManager
        .getUserInventory(owner, robloxUsername)
        .catch(() => null);
      if (read?.success && read.data?.items) return read;
    }

    // No lobby owner, or it could not answer. An executor bot can read its own
    // player list, so it is worth asking rather than giving up.
    const direct = await this.ctx.gameSessionManager
      .getUserInventory(botId, robloxUsername)
      .catch(() => null);
    return direct ?? { success: false as const };
  }

  /**
   * Re-read a user's inventory from the game and store it.
   *
   * A refresh asked for while one is in flight is QUEUED, never dropped. The
   * read can take two round-trips at up to 45s each, and the legs of one trade
   * routinely complete inside that window - so dropping the newer request left
   * the stored inventory as of the first leg, with nothing to correct it: after
   * a user's initial import, a completed trade is the only thing that ever
   * refreshes them.
   */
  public async fetchAndUpdateUserInventory(
    botId: Bot["id"],
    userId: User["id"],
    robloxUsername: User["robloxUsername"],
  ): Promise<void> {
    const inFlight = BaseEventHandler.pendingInventoryFetches.get(userId);
    if (inFlight) {
      inFlight.next = { botId, robloxUsername };
      return;
    }
    const state: {
      next: { botId: Bot["id"]; robloxUsername: User["robloxUsername"] } | null;
    } = { next: null };
    BaseEventHandler.pendingInventoryFetches.set(userId, state);

    try {
      const response = await this.readUserInventory(botId, robloxUsername);
      if (response.success && response.data?.items) {
        await this.ctx.inventoryService.updateUserInventory(
          userId,
          response.data.items,
        );
      } else {
        // Said out loud. A failed read used to resolve silently, so every way
        // this can fail - no lobby owner, the player left, the executor timed
        // out - produced no output at all, and the bug read as intermittent and
        // unexplained because nothing counted it.
        this.log("warn", "User inventory not refreshed: the game read failed", {
          botId,
          userId,
          robloxUsername,
        });
      }
    } catch (error: unknown) {
      this.log("error", "Failed to fetch and update user inventory", {
        botId,
        userId,
        robloxUsername,
        error,
      });
    } finally {
      BaseEventHandler.pendingInventoryFetches.delete(userId);
    }

    // One queued follow-up, not a chain. Whatever arrived while this ran is the
    // freshest ask, and running it once is enough; recursing per queued request
    // would let a busy user hold a read loop open indefinitely.
    const queued = state.next;
    if (queued)
      await this.fetchAndUpdateUserInventory(
        queued.botId,
        userId,
        queued.robloxUsername,
      );
  }

  /**
   * Read the user's inventory again later, for the items they have not claimed.
   *
   * See USER_CLAIM_REFRESH_MS: a payout is not in a player's inventory until
   * they tap Claim, so the read at completion is taken mid-flight. Nothing can
   * observe the tap, so this looks again instead of inventing the quantities.
   */
  protected scheduleUserInventoryRefresh(
    botId: Bot["id"],
    userId: User["id"],
    robloxUsername: User["robloxUsername"],
  ): void {
    for (const delay of USER_CLAIM_REFRESH_MS) {
      setTimeout(() => {
        void this.fetchAndUpdateUserInventory(botId, userId, robloxUsername);
      }, delay).unref();
    }
  }

  /**
   * ``readerBotId`` is the bot whose executor performs the read. It defaults to
   * the bot itself, which is right for an executor bot reading its own stock.
   * A screen-reader trade bot cannot answer, so its lobby owner reads it as an
   * ordinary player in the same server.
   */
  public async updateBotInventory(
    bot: Bot,
    readerBotId: Bot["id"] = bot.id,
  ): Promise<void> {
    const inventoryResponse =
      await this.ctx.gameSessionManager.getUserInventory(readerBotId, bot.name);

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
    this.log("info", "Remaining actionable legs", {
      remainingBotIds: actionableLegs(parentTrade.botTrades).map(
        (leg) => leg.botId,
      ),
    });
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

  /**
   * The bot's current stock of the given items, however this bot can be asked.
   *
   * Routed by DRIVER, never by trying one read and seeing. A screen-reading bot
   * cannot answer get_inventory_quantities at all, so asking it first burns a
   * round trip that provably cannot succeed - measured at ~400ms every time,
   * on the critical path - before falling back to its lobby owner, which reads
   * it as an ordinary player in the same server.
   *
   * Throws when nothing could read it. A read that did not happen is not
   * evidence about the trade in either direction, and callers must not soften
   * it into one.
   */
  protected async readBotStock(
    botId: Bot["id"],
    items: Array<Pick<TradeItem, "name" | "category">>,
    baseline: StockItem[] = [],
  ): Promise<Record<string, number>> {
    if (!(await this.ctx.botService.isScreenReader(botId))) {
      const direct =
        await this.ctx.gameSessionManager.getBotInventoryQuantities(
          botId,
          items,
        );
      if (!direct.success || !direct.data?.quantities)
        throw new Error(
          `Targeted inventory lookup returned no data for bot ${botId}: ${direct.error ?? "no quantities"}`,
        );
      return direct.data.quantities;
    }

    const owner = await this.ctx.botService.getLobbyOwnerFor(botId);
    if (!owner)
      throw new Error(`No lobby owner could read the stock of bot ${botId}`);

    const botName = await this.ctx.botService.getBotName(botId);
    const response = await this.ctx.gameSessionManager.getUserInventory(
      owner,
      botName,
      SETTLEMENT_READ_TIMEOUT_MS,
    );
    if (!response.success || !response.data?.items)
      throw new Error(
        `Lobby owner ${owner} could not read the stock of bot ${botId}: ${response.error ?? "no inventory data"}`,
      );

    // Parsed, not cast. A bot action's `data` is z.record(z.unknown()) and the
    // typed response is a hand-written assertion over it, so nothing has
    // checked this is even an array - Lua encodes an empty one as {}.
    const current = ItemsMapSchema.parse(response.data.items);

    if (baseline.length) {
      const lost = unexplainedLosses(baseline, current, items);
      if (lost.length > 0)
        throw new Error(
          `Stock read for bot ${botId} is missing ${lost.length} item(s) this trade never touched, so it cannot witness settlement: ${lost.slice(0, 10).join(", ")}`,
        );
    }

    return quantitiesFor(current, items);
  }
}
