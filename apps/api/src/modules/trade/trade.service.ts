import {
  INVENTORY_VERIFY_THRESHOLD,
  SLOW_TRADE_TX_LOG_THRESHOLD_MS,
  TRADE_CANCELLATION_COOLDOWN,
  TRADE_CANCELLATION_MAX_SECONDS,
  TRADE_CANCELLATION_STEP_SECONDS,
  TRADE_CANCELLATION_WINDOW_SECONDS,
  TRADE_CLEANUP_JOB_BACKOFF_MS,
  TRADE_TRANSACTION_TIMEOUT_MS,
  TRADE_VALIDITY_TIMEOUT_MS,
} from "@api/src/modules/trade/trade.constants";
import {
  Bot,
  BotTradeStatus,
  ItemDetails,
  Prisma,
  Role,
  Trade,
  TradeCancelReason,
  TradeItem,
  TradeRole,
  TradeStatus,
  User,
} from "@bloxswaps/database";
import {
  CreateTradeDto,
  TradeItemRequestDto,
  TradeResponseDto,
} from "@bloxswaps/dto";
import { InjectQueue } from "@nestjs/bullmq";
import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { Queue } from "bullmq";
import { differenceInSeconds, subMilliseconds, subSeconds } from "date-fns";
import Decimal from "decimal.js";
import { BotService } from "../bot/bot.service";
import { PrismaService } from "../prisma/prisma.service";
import { PubSubService } from "../pubsub/pubsub.service";
import { SettingService } from "../setting/setting.service";
import { UserService } from "../user/user.service";
import {
  Allocation,
  ExpiredTrade,
  ItemInput,
  PricedItemDetails,
  TradeCleanupJobData,
  TradeMap,
  TradeMapEntry,
} from "./trade.types";

@Injectable()
export class TradeService {
  private readonly logger = new Logger(TradeService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly pubSub: PubSubService,
    private readonly userService: UserService,
    private readonly settingService: SettingService,
    private readonly botService: BotService,
    @InjectQueue("trade") private readonly tradeQueue: Queue,
  ) {}

  /**
   * Get the item details and most recent price for the given item ids
   */
  private async getItemDetails(itemIds: ItemDetails["id"][]) {
    const tradeItemDetails = await this.prisma.itemDetails.findMany({
      where: {
        id: {
          in: itemIds,
        },
      },
      // Include the current prices
      include: {
        prices: {
          orderBy: {
            createdAt: "desc",
          },
          take: 1,
        },
      },
    });

    return tradeItemDetails;
  }

  /**
   * Check that we have a price for a given item
   */
  private checkPricesExist(itemDetails: PricedItemDetails[]) {
    itemDetails.forEach((itemDetail) => {
      if (!itemDetail.prices.length) {
        throw new BadRequestException(
          `Could not fulfill trade because a price does not exist for ${itemDetail.displayName} (${itemDetail.type})`,
        );
      }
    });
  }

  /**
   * Map a trade item given to us in a request to the same object with
   * its item details attached
   */
  private mapTradeItems(
    tradeItems: TradeItemRequestDto[],
    itemDetails: PricedItemDetails[],
  ): TradeMapEntry[] {
    return tradeItems.map((tradeItem) => {
      const details = itemDetails.find(
        (details) => details.id === tradeItem.id,
      );
      if (!details) {
        throw new BadRequestException(
          `Item details not found for item ID: ${tradeItem.id}`,
        );
      }
      return { ...tradeItem, itemDetails: details };
    });
  }

  /**
   * Check that there is enough of a desired item to give it to a user
   */
  private checkAvailability({ quantity, itemDetails }: TradeMapEntry) {
    if (quantity > itemDetails.availableQuantity) {
      throw new BadRequestException(
        `An insufficient quantity of ${itemDetails.displayName} (${itemDetails.type}) are available to fulfill your trade. There are currently ${itemDetails.availableQuantity} available`,
      );
    }
  }

  /**
   * Check that receiving a certain quantity of items from a user in a trade would not
   * cause us to exceed our overstock limit
   */
  private checkStockLimit({ quantity, itemDetails }: TradeMapEntry) {
    if (quantity + itemDetails.totalQuantity > itemDetails.stockLimit) {
      throw new BadRequestException(
        `Stock limit exceeded. A maximum of ${Math.max(
          0,
          itemDetails.stockLimit - itemDetails.totalQuantity,
        )} ${itemDetails.displayName} (${
          itemDetails.type
        }) are currently being accepted in trades`,
      );
    }
  }

  /**
   * Get the total buy or sell side trade value for a set of items and their quantities
   */
  private getPositionValue(
    items: TradeMapEntry[],
    price: "buyPrice" | "sellPrice",
  ) {
    return items.reduce<Decimal>(
      (accumulator, { quantity, itemDetails }) =>
        accumulator.plus(itemDetails.prices[0][price].times(quantity)),
      new Decimal(0),
    );
  }

  /**
   * Map a trade map entry to a trade item input for database creation
   */
  private mapTradeMapEntryToTradeItem(
    { quantity, itemDetails }: TradeMapEntry,
    tradeRole: TradeRole,
  ) {
    return {
      quantity,
      tradeRole,
      itemDetailsId: itemDetails.id,
      priceId: this.getLatestPriceId(itemDetails),
    };
  }

  /**
   * Safely fetch the latest price id from item details.
   */
  private getLatestPriceId(itemDetails: PricedItemDetails): number {
    // getItemDetails ensures only the latest price is included
    return itemDetails.prices[0]?.id ?? 0;
  }

  /**
   * Greedy allocation of APP-side items across bots, prioritizing the give-bot
   * @param receiveItems The items to allocate
   * @param botsByLoad The bots to allocate the items to, ordered by load
   * @param giveBotId The ID of the bot to give the items to
   * @returns The allocation of items to bots
   * {
   *   [botId]: {
   *     appItems: [
   *       { itemDetailsId: string; priceId: number; quantity: number }
   *     ]
   *   }
   * }
   */
  private allocateReceiveItems(
    receiveItems: TradeMapEntry[],
    botsByLoad: Array<{
      id: Bot["id"];
      inventories: { itemDetailsId: string; quantity: number }[];
    }>,
    giveBotId: Bot["id"],
  ) {
    const allocation: Allocation = {};

    const botInventoryMap = new Map<string, Map<string, number>>();
    for (const b of botsByLoad) {
      botInventoryMap.set(
        b.id,
        new Map(b.inventories.map((inv) => [inv.itemDetailsId, inv.quantity])),
      );
      allocation[b.id] = { appItems: [] };
    }

    const botsOrder = [
      giveBotId,
      ...botsByLoad.map((b) => b.id).filter((id) => id !== giveBotId),
    ];

    for (const entry of receiveItems) {
      let remaining = entry.quantity;
      for (const botId of botsOrder) {
        if (remaining <= 0) break;
        const inv = botInventoryMap.get(botId);
        const available = inv?.get(entry.itemDetails.id) ?? 0;
        if (available <= 0) continue;
        const take = Math.min(available, remaining);
        if (take > 0) {
          allocation[botId].appItems.push({
            itemDetailsId: entry.itemDetails.id,
            priceId: this.getLatestPriceId(entry.itemDetails),
            quantity: take,
          });
          inv?.set(entry.itemDetails.id, available - take);
          remaining -= take;
        }
      }
      if (remaining > 0) {
        throw new BadRequestException(
          `Insufficient per-bot inventory to fulfill ${entry.itemDetails.displayName} (${entry.itemDetails.type})`,
        );
      }
    }

    return allocation;
  }

  /**
   * For each bot, get the total quantity of each item reserved by in-progress trades.
   * Queries from bot_trade first (small set) to avoid scanning the large set from trade_item joined to bot_trade for active bot trades.
   */
  private async getInProgressReservationsByBotAndItem(
    itemDetailsIds: string[],
  ) {
    if (itemDetailsIds.length === 0) {
      return new Map<string, Map<string, number>>();
    }

    const inProgressBotTrades = await this.prisma.botTrade.findMany({
      where: { status: BotTradeStatus.IN_PROGRESS },
      select: {
        botId: true,
        items: {
          where: {
            tradeRole: TradeRole.APP,
            itemDetailsId: { in: itemDetailsIds },
          },
          select: { itemDetailsId: true, quantity: true },
        },
      },
    });

    // A map of bot ids to item ids and quantity reserved of that item by each bot
    const reservationsByBot = new Map<string, Map<string, number>>();

    for (const { botId, items } of inProgressBotTrades) {
      for (const { itemDetailsId, quantity } of items) {
        const byItem =
          reservationsByBot.get(botId) ?? new Map<string, number>();
        byItem.set(itemDetailsId, (byItem.get(itemDetailsId) ?? 0) + quantity);
        reservationsByBot.set(botId, byItem);
      }
    }

    return reservationsByBot;
  }

  private applyReservationsToBotInventories(
    botsByLoad: Array<{
      id: Bot["id"];
      inventories: { itemDetailsId: string; quantity: number }[];
    }>,
    reservationsByBot: Map<string, Map<string, number>>,
  ) {
    return botsByLoad.map((bot) => {
      const reservedByItem = reservationsByBot.get(bot.id);
      if (!reservedByItem) {
        return bot;
      }

      return {
        ...bot,
        inventories: bot.inventories.map((inventory) => ({
          ...inventory,
          quantity: Math.max(
            0,
            inventory.quantity -
              (reservedByItem.get(inventory.itemDetailsId) ?? 0),
          ),
        })),
      };
    });
  }

  /**
   * Updates item available quantities, creates a new trade and its bot trades
   */
  private async trade(
    tradeMap: TradeMap,
    userId: User["id"],
    giveItemsValue: Decimal,
    receiveItemsValue: Decimal,
  ) {
    const netValue = giveItemsValue.minus(receiveItemsValue);

    // TO-DO: Fix bot available quantity allocation race condition
    const receiveItemDetailsIds = [
      ...new Set(tradeMap.receiveItems.map((item) => item.itemDetails.id)),
    ];

    const [botsByLoad, reservationsByBot, botInventories] = await Promise.all([
      this.botService.getBotsOrderedByLoad(),
      this.getInProgressReservationsByBotAndItem(receiveItemDetailsIds),
      this.prisma.botInventory.findMany({
        where: { itemDetailsId: { in: receiveItemDetailsIds } },
        select: { botId: true, itemDetailsId: true, quantity: true },
      }),
    ]);

    if (botsByLoad.length === 0)
      throw new InternalServerErrorException("No bots available to trade with");

    const botsWithInventory = botsByLoad.map((bot) => ({
      ...bot,
      inventories: botInventories.filter((inv) => inv.botId === bot.id),
    }));

    const botsWithEffectiveInventory = this.applyReservationsToBotInventories(
      botsWithInventory,
      reservationsByBot,
    );

    // Choose the least loaded bot to give the items to
    const giveBot = botsByLoad[0];
    // Allocate the receive items to the bots by load, prioritizing the give bot
    const allocation = this.allocateReceiveItems(
      tradeMap.receiveItems,
      botsWithEffectiveInventory,
      giveBot.id,
    );

    const botIdsInTrade = Object.keys(allocation).filter(
      (botId) => allocation[botId].appItems.length > 0 || botId === giveBot.id,
    );

    // Prepare per-bot items
    const perBotItems = new Map<string, ItemInput[]>();

    for (const botId of botIdsInTrade) {
      perBotItems.set(botId, []);
    }

    // Add USER-give items to giveBot
    const userItems: ItemInput[] = tradeMap.giveItems.map((item) =>
      this.mapTradeMapEntryToTradeItem(item, TradeRole.USER),
    );
    const giveBotItems = perBotItems.get(giveBot.id);
    if (giveBotItems) giveBotItems.push(...userItems);

    // Add APP (what we give to the user) items per allocation
    for (const [botId, { appItems }] of Object.entries(allocation)) {
      const arr = perBotItems.get(botId);
      if (!arr) continue;
      for (const ai of appItems) {
        arr.push({
          quantity: ai.quantity,
          tradeRole: TradeRole.APP,
          itemDetailsId: ai.itemDetailsId,
          priceId: ai.priceId,
        });
      }
    }

    // Create BotTrades in execution order (giveBot first)
    const orderedBotIds = [
      giveBot.id,
      ...botIdsInTrade.filter((id) => id !== giveBot.id),
    ];
    let order = 1;
    const botTrades: Prisma.BotTradeCreateWithoutTradeInput[] = [];
    for (const botId of orderedBotIds) {
      const items = perBotItems.get(botId) || [];
      if (items.length === 0) continue;

      const botTrade: Prisma.BotTradeCreateWithoutTradeInput = {
        executionOrder: order++,
        bot: { connect: { id: botId } },
        items: {
          create: items.map<Prisma.TradeItemCreateWithoutBotTradeInput>(
            (i) => ({
              quantity: i.quantity,
              tradeRole: i.tradeRole,
              itemDetails: { connect: { id: i.itemDetailsId } },
              price: { connect: { id: i.priceId } },
            }),
          ),
        },
      };
      botTrades.push(botTrade);
    }

    const txStart = performance.now();
    let createMs = 0;
    let updateMs = 0;
    const trade = await this.prisma.$transaction(
      async (tx) => {
        const createStart = performance.now();
        const createdTrade = await tx.trade.create({
          data: {
            user: { connect: { id: userId } },
            userItemsValue: giveItemsValue,
            appItemsValue: receiveItemsValue,
            netValue: netValue,
            botTrades: {
              create: botTrades,
            },
          },
          include: {
            botTrades: {
              include: {
                items: { include: { price: true } },
                bot: true,
              },
            },
          },
        });
        createMs = performance.now() - createStart;

        // Atomically decrement availableQuantity last so row locks on
        // item_details are held for the shortest possible window before COMMIT.
        // Rows that would go negative are not updated, so the returned count
        // tells us items failed the availability guard.
        if (tradeMap.receiveItems.length) {
          const receiveItemValues = tradeMap.receiveItems.map(
            (item) => Prisma.sql`(${item.id}::text, ${item.quantity}::int)`,
          );

          const updateStart = performance.now();
          const decrementedRows = await tx.$queryRaw<{ id: string }[]>`
            UPDATE item_details i
            SET available_quantity = i.available_quantity - v.qty
            FROM (VALUES ${Prisma.join(receiveItemValues)}) AS v(id, qty)
            WHERE i.id = v.id
              AND i.available_quantity >= v.qty
            RETURNING i.id
          `;
          updateMs = performance.now() - updateStart;

          if (decrementedRows.length !== tradeMap.receiveItems.length) {
            throw new BadRequestException(
              "One or more items are no longer available in the requested quantity",
            );
          }
        }

        return createdTrade;
      },
      { timeout: TRADE_TRANSACTION_TIMEOUT_MS },
    );
    const totalMs = performance.now() - txStart;
    if (totalMs > SLOW_TRADE_TX_LOG_THRESHOLD_MS) {
      this.logger.warn(
        `slow trade tx total=${totalMs.toFixed(1)}ms create=${createMs.toFixed(1)}ms update=${updateMs.toFixed(1)}ms tradeId=${trade.id} botTrades=${botTrades.length} receiveItems=${tradeMap.receiveItems.length}`,
      );
    }

    await Promise.all([
      // Publish updated quantities after transaction commits
      ...tradeMap.receiveItems.map((item) =>
        this.pubSub.publish("item:quantity", {
          itemDetailsId: item.id,
          availableQuantity: item.itemDetails.availableQuantity - item.quantity,
        }),
      ),
      // Add a cleanup job for this newly created trade,
      this.queueTradeCleanupJob(trade.id),
    ]);

    return trade;
  }

  /**
   * Checks whether a user has an ongoing trade
   */
  private async hasOngoingTrade(userId: User["id"]) {
    const trade = await this.prisma.trade.findFirst({
      where: {
        userId,
        status: TradeStatus.IN_PROGRESS,
        createdAt: {
          gt: subMilliseconds(new Date(), TRADE_VALIDITY_TIMEOUT_MS),
        },
      },
    });

    return !!trade;
  }

  /**
   * Computes remaining cancellation cooldown based on user cancellation frequency
   * over a rolling time window.
   */
  private async getCancellationCooldownRemainingSeconds(userId: User["id"]) {
    const now = new Date();
    const recentUserCancellations = await this.prisma.trade.findMany({
      where: {
        userId,
        cancelReason: {
          in: [
            TradeCancelReason.USER_CANCELLED,
            TradeCancelReason.DECLINED_IN_GAME,
          ],
        },
        status: {
          in: [TradeStatus.CANCELLED, TradeStatus.PARTIALLY_COMPLETED],
        },
        updatedAt: {
          not: null,
          gte: subSeconds(now, TRADE_CANCELLATION_WINDOW_SECONDS),
        },
      },
      orderBy: { updatedAt: "desc" },
      select: { updatedAt: true },
    });

    if (
      !recentUserCancellations.length ||
      !recentUserCancellations[0].updatedAt
    )
      return 0;

    const cooldownSeconds = Math.min(
      TRADE_CANCELLATION_MAX_SECONDS,
      TRADE_CANCELLATION_COOLDOWN +
        Math.max(0, recentUserCancellations.length - 1) *
          TRADE_CANCELLATION_STEP_SECONDS,
    );
    const elapsed = differenceInSeconds(
      now,
      recentUserCancellations[0].updatedAt,
    );
    return Math.max(0, cooldownSeconds - elapsed);
  }

  async createTrade(
    args: CreateTradeDto,
    userId: User["id"],
    userRoles: User["roles"] = [],
  ) {
    await this.ensureTradePreconditions(userId, userRoles);

    const tradeMap = await this.buildTradeMapFromArgs(args);

    const { giveItemsValue, receiveItemsValue, netTradeValue } =
      this.composeTradeValues(tradeMap);

    await this.ensureUserInventoryCoversGiveItems(
      tradeMap.giveItems,
      receiveItemsValue,
      userId,
    );

    // Ensure the user has sufficient site balance after trade
    const siteBalance = await this.userService.getUserSiteBalance(userId);
    if (siteBalance.plus(netTradeValue).lessThan(0))
      throw new BadRequestException(
        `Insufficient site balance to complete trade. You need ${siteBalance
          .plus(netTradeValue)
          .absoluteValue()} more balance`,
      );

    const trade = await this.trade(
      tradeMap,
      userId,
      giveItemsValue,
      receiveItemsValue,
    );

    return trade;
  }

  /**
   * Consolidated precondition checks for trade creation.
   */
  private async ensureTradePreconditions(
    userId: User["id"],
    userRoles: User["roles"] = [],
  ): Promise<void> {
    if (await this.userService.userIsBanned(userId))
      throw new BadRequestException(
        "You are banned from trading for misconduct",
      );

    if (
      !userRoles.includes(Role.ADMIN) &&
      !(await this.settingService.getSetting("trade.active"))
    )
      throw new ServiceUnavailableException(
        "Trading is currently unavailable. Please try again later.",
      );

    if (await this.hasOngoingTrade(userId))
      throw new BadRequestException(
        "There is already a trade in progress. Cancel it to create a new trade",
      );

    if (userRoles.includes(Role.ADMIN)) return;

    const cooldownRemaining =
      await this.getCancellationCooldownRemainingSeconds(userId);
    if (cooldownRemaining > 0) {
      throw new BadRequestException(
        `You must wait ${cooldownRemaining} seconds before creating a new trade`,
      );
    }
  }

  /**
   * Build the trade map and run input validations.
   */
  private async buildTradeMapFromArgs(args: CreateTradeDto): Promise<TradeMap> {
    const giveItemIds = args.giveItems.map((item) => item.id);
    const receiveItemIds = args.receiveItems.map((item) => item.id);

    // Ensure no item is both given and received
    const uniqueItems = new Set([...giveItemIds, ...receiveItemIds]);
    if (uniqueItems.size < giveItemIds.length + receiveItemIds.length)
      throw new BadRequestException(
        "Cannot give and receive the same item in a trade",
      );

    const [giveTradeDetails, receiveTradeDetails] = await Promise.all([
      this.getItemDetails(giveItemIds),
      this.getItemDetails(receiveItemIds),
    ]);

    this.checkPricesExist(giveTradeDetails);
    this.checkPricesExist(receiveTradeDetails);

    const tradeMap: TradeMap = {
      giveItems: this.mapTradeItems(args.giveItems, giveTradeDetails),
      receiveItems: this.mapTradeItems(args.receiveItems, receiveTradeDetails),
    };

    // Validate per-side constraints
    tradeMap.receiveItems.forEach((entry) => {
      this.checkAvailability(entry);
    });
    tradeMap.giveItems.forEach((entry) => {
      this.checkStockLimit(entry);
    });

    return tradeMap;
  }

  /**
   * Compute trade values derived from the trade map.
   */
  private composeTradeValues(tradeMap: TradeMap): {
    giveItemsValue: Decimal;
    receiveItemsValue: Decimal;
    netTradeValue: Decimal;
  } {
    const giveItemsValue = this.getPositionValue(
      tradeMap.giveItems,
      "buyPrice",
    );
    const receiveItemsValue = this.getPositionValue(
      tradeMap.receiveItems,
      "sellPrice",
    );
    const netTradeValue = giveItemsValue.minus(receiveItemsValue);
    return { giveItemsValue, receiveItemsValue, netTradeValue };
  }

  /**
   * Get all the items that must be returned to the available pool from a trade
   * Consists of all APP items from bot trades that didn't complete
   */
  getUncompletedAppItems(trade: ExpiredTrade) {
    return trade.botTrades
      .filter((botTrade) => botTrade.status !== BotTradeStatus.COMPLETED)
      .flatMap((botTrade) =>
        botTrade.items.filter((item) => item.tradeRole === TradeRole.APP),
      );
  }

  /**
   * For the given trade items and quantities, increment each items available quantity,
   * returning them to the available trading pool
   */
  async freeItemAvailibility(
    tradeItems: Pick<TradeItem, "itemDetailsId" | "quantity">[],
  ) {
    // Increment up the available quantities
    await Promise.all(
      tradeItems.map(async ({ itemDetailsId, quantity }) => {
        const updated = await this.prisma.itemDetails.update({
          where: {
            id: itemDetailsId,
          },
          data: {
            availableQuantity: {
              increment: quantity,
            },
          },
        });

        await this.pubSub.publish("item:quantity", {
          itemDetailsId: updated.id,
          availableQuantity: updated.availableQuantity,
        });
      }),
    );
  }

  async cancelTrades(
    trades: Prisma.TradeGetPayload<{
      include: { botTrades: { include: { items: true } } };
    }>[],
    status: TradeStatus = TradeStatus.CANCELLED,
  ) {
    // Cancel trades
    await this.prisma.botTrade.updateMany({
      where: {
        id: {
          in: trades.flatMap((trade) => trade.botTrades.map((bt) => bt.id)),
        },
        status: BotTradeStatus.IN_PROGRESS,
      },
      data: { status: BotTradeStatus.CANCELLED },
    });

    await this.prisma.trade.updateManyAndReturn({
      where: {
        status: TradeStatus.IN_PROGRESS,
        id: {
          in: trades.map((trade) => trade.id),
        },
      },
      data: {
        status,
        updatedAt: new Date(),
        cancelReason: TradeCancelReason.USER_CANCELLED,
      },
    });

    // Return items back to the available pool
    await this.freeItemAvailibility(
      trades.flatMap((trade) => this.getUncompletedAppItems(trade)),
    );
  }

  /**
   * Cancel all ongoing trades for a given user
   */
  async cancelOngoingTrades(userId: User["id"]) {
    const ongoingTrades = await this.prisma.trade.findMany({
      where: {
        userId: userId,
        status: TradeStatus.IN_PROGRESS,
        createdAt: {
          gt: subMilliseconds(new Date(), TRADE_VALIDITY_TIMEOUT_MS),
        },
      },
      include: {
        botTrades: {
          include: { items: true },
        },
      },
    });

    const hasCompletedBotTrades = ongoingTrades.some((trade) =>
      trade.botTrades.some((bt) => bt.status === BotTradeStatus.COMPLETED),
    );

    await this.cancelTrades(
      ongoingTrades,
      hasCompletedBotTrades
        ? TradeStatus.PARTIALLY_COMPLETED
        : TradeStatus.CANCELLED,
    );
  }

  async getTrade(tradeId: Trade["id"]) {
    const trade = await this.prisma.trade.findFirst({
      where: { id: tradeId },
      include: {
        botTrades: {
          include: { items: { include: { price: true } }, bot: true },
        },
      },
    });

    if (!trade) throw new NotFoundException("Trade not found");

    return trade;
  }

  /**
   * Get a user's trade. A user can only access their own trades.
   */
  async getUserTrade(tradeId: Trade["id"], userId: User["id"]) {
    const trade = await this.prisma.trade.findFirst({
      where: {
        id: tradeId,
        userId,
      },
      include: {
        botTrades: {
          include: { items: { include: { price: true } }, bot: true },
        },
      },
    });

    if (!trade) throw new NotFoundException("Invalid trade");

    return trade;
  }

  /**
   * Get all trades for a user, including active trades.
   */
  async getUserTradesByRobloxUsername(robloxUsername: User["robloxUsername"]) {
    return await this.prisma.trade.findMany({
      where: {
        user: {
          robloxUsername: { equals: robloxUsername },
        },
      },
      include: {
        botTrades: {
          include: { items: { include: { price: true } }, bot: true },
        },
      },
    });
  }

  /**
   * Get all past trades for a user.
   */
  async getUserPastTrades(userId: User["id"]) {
    return await this.prisma.trade.findMany({
      where: {
        userId,
        status: { not: TradeStatus.IN_PROGRESS },
      },
      orderBy: { createdAt: "desc" },
      include: {
        botTrades: {
          include: { items: { include: { price: true } }, bot: true },
        },
      },
    });
  }

  /**
   * Get active trade for a given user
   */
  async getUserActiveTrade(userId: User["id"]): Promise<TradeResponseDto> {
    const trade = await this.prisma.trade.findFirst({
      where: {
        userId,
        status: TradeStatus.IN_PROGRESS,
        createdAt: {
          gt: subMilliseconds(new Date(), TRADE_VALIDITY_TIMEOUT_MS),
        },
      },
      include: {
        botTrades: {
          include: {
            items: { include: { price: true } },
            bot: true,
          },
        },
      },
    });

    if (!trade) throw new NotFoundException("Invalid trade");

    return trade;
  }

  private async ensureUserInventoryCoversGiveItems(
    giveItems: TradeMapEntry[],
    receiveItemsValue: Decimal,
    userId: User["id"],
  ) {
    // Only enforce when the trade value meets the threshold
    if (
      !receiveItemsValue.greaterThanOrEqualTo(
        Decimal(INVENTORY_VERIFY_THRESHOLD),
      )
    )
      return;

    if (!(await this.userService.userHasImportedInventory(userId)))
      throw new BadRequestException(
        "Import your inventory first to continue with this trade",
      );

    // Aggregate required quantities per item
    const required = new Map<
      string,
      { qty: number; details: PricedItemDetails }
    >();
    for (const entry of giveItems) {
      const current = required.get(entry.itemDetails.id)?.qty ?? 0;
      required.set(entry.itemDetails.id, {
        qty: current + entry.quantity,
        details: entry.itemDetails,
      });
    }

    // Fetch the user's imported inventory for those items
    const userInventory = await this.prisma.userInventory.findMany({
      where: { userId, itemDetailsId: { in: [...required.keys()] } },
      select: { itemDetailsId: true, quantity: true },
    });

    const owned = new Map(
      userInventory.map((i) => [i.itemDetailsId, i.quantity]),
    );

    // Fail if any required quantity exceeds the imported inventory
    for (const [itemDetailsId, { qty, details }] of required.entries()) {
      const have = owned.get(itemDetailsId) ?? 0;
      if (have < qty) {
        throw new BadRequestException(
          `Your imported inventory shows ${have} ${details.displayName} (${details.type}); this trade needs ${qty}.`,
        );
      }
    }
  }

  private async queueTradeCleanupJob(tradeId: Trade["id"]) {
    const jobId = `cleanup-${tradeId}`;

    await this.tradeQueue.add(
      "cleanup",
      {
        tradeId: tradeId,
      } as TradeCleanupJobData,
      {
        jobId,
        delay: TRADE_VALIDITY_TIMEOUT_MS,
        backoff: TRADE_CLEANUP_JOB_BACKOFF_MS,
        attempts: Number.MAX_SAFE_INTEGER, // Unlimited attempts, we want to keep trying until we have cleaned up this trade
        removeOnComplete: true,
      },
    );
  }
}
