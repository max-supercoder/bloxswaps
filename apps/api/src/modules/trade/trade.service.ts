import {
  Bot,
  BotTradeStatus,
  ItemDetails,
  Prisma,
  Role,
  Trade,
  TradeRole,
  TradeStatus,
  User,
} from '@bloxswaps/database';
import { CreateTradeDto, TradeBotResponseDto, TradeItemRequestDto } from '@bloxswaps/dto';
import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { subSeconds } from 'date-fns';
import { Decimal } from 'decimal.js';
import {
  Allocation,
  ItemInput,
  PricedItemDetails,
  TradeMap,
  TradeMapEntry,
} from 'src/common/types/trade.types';
import { INVENTORY_VERIFY_THRESHOLD, TRADE_VALIDITY_TIMEOUT } from 'src/constants/trade.constants';
import { PrismaService } from '../prisma/prisma.service';
import { SettingService } from '../setting/setting.service';
import { UserService } from '../user/user.service';

@Injectable()
export class TradeService {
  constructor(
    private prisma: PrismaService,
    private userService: UserService,
    private settingService: SettingService
  ) {}

  /**
   * Get the item details and most recent price for the given item ids
   */
  private async getItemDetails(itemIds: ItemDetails['id'][]) {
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
            createdAt: 'desc',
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
          `Could not fulfill trade because a price does not exist for ${itemDetail.displayName} (${itemDetail.type})`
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
    itemDetails: PricedItemDetails[]
  ): TradeMapEntry[] {
    return tradeItems.map((tradeItem) => {
      const details = itemDetails.find((details) => details.id === tradeItem.id);
      if (!details) {
        throw new BadRequestException(`Item details not found for item ID: ${tradeItem.id}`);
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
        `An insufficient quantity of ${itemDetails.displayName} (${itemDetails.type}) are available to fulfill your trade. There are currently ${itemDetails.availableQuantity} available`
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
        `Stock limit exceeded. A maximum of ${Math.max(0, itemDetails.stockLimit - itemDetails.totalQuantity)} ${itemDetails.displayName} (${itemDetails.type}) are currently being accepted in trades`
      );
    }
  }

  /**
   * Get the total buy or sell side trade value for a set of items and their quantities
   */
  private getPositionValue(items: TradeMapEntry[], price: 'buyPrice' | 'sellPrice') {
    return items.reduce<Decimal>(
      (accumulator, { quantity, itemDetails }) =>
        accumulator.plus(itemDetails.prices[0][price].times(quantity)),
      new Decimal(0)
    );
  }

  /**
   * Map a trade map entry to a trade item input for database creation
   */
  private mapTradeMapEntryToTradeItem(
    { quantity, itemDetails }: TradeMapEntry,
    tradeRole: TradeRole
  ) {
    return {
      quantity,
      tradeRole,
      itemDetailsId: itemDetails.id,
      priceId: itemDetails.prices[0].id,
    };
  }

  /**
   * Choose bots ordered by least in-progress load
   */
  private async getBotsOrderedByLoad() {
    const [bots, inProgress] = await Promise.all([
      this.prisma.bot.findMany({
        select: {
          id: true,
          name: true,
          linkCode: true,
          image: true,
          createdAt: true,
          inventories: {
            select: { itemDetailsId: true, quantity: true },
          },
        },
      }),
      this.prisma.botTrade.findMany({
        where: { status: BotTradeStatus.IN_PROGRESS },
        select: { botId: true },
      }),
    ]);

    const loadMap = new Map<string, number>();
    for (const row of inProgress) {
      loadMap.set(row.botId, (loadMap.get(row.botId) ?? 0) + 1);
    }

    return bots
      .map((b) => ({
        ...b,
        load: loadMap.get(b.id) ?? 0,
      }))
      .sort((a, b) => a.load - b.load);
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
      id: string;
      inventories: { itemDetailsId: string; quantity: number }[];
    }>,
    giveBotId: string
  ) {
    const allocation: Allocation = {};

    const botInventoryMap = new Map<string, Map<string, number>>();
    for (const b of botsByLoad) {
      botInventoryMap.set(
        b.id,
        new Map(b.inventories.map((inv) => [inv.itemDetailsId, inv.quantity]))
      );
      allocation[b.id] = { appItems: [] };
    }

    const botsOrder = [giveBotId, ...botsByLoad.map((b) => b.id).filter((id) => id !== giveBotId)];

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
            priceId:
              entry.itemDetails.prices.length > 0 ? (entry.itemDetails.prices.at(-1)?.id ?? 0) : 0,
            quantity: take,
          });
          inv?.set(entry.itemDetails.id, available - take);
          remaining -= take;
        }
      }
      if (remaining > 0) {
        throw new BadRequestException(
          `Insufficient per-bot inventory to fulfill ${entry.itemDetails.displayName} (${entry.itemDetails.type})`
        );
      }
    }

    return allocation;
  }

  /**
   * Updates item available quantities, creates a new trade and its bot trades
   */
  private async trade(
    tradeMap: TradeMap,
    userId: User['id'],
    giveItemsValue: Decimal,
    receiveItemsValue: Decimal
  ) {
    const botsByLoad = await this.getBotsOrderedByLoad();
    if (botsByLoad.length === 0)
      throw new InternalServerErrorException('No bots available to trade with');

    // Choose the least loaded bot to give the items to
    const giveBot = botsByLoad[0];
    // Allocate the receive items to the bots by load, prioritizing the give bot
    const allocation = this.allocateReceiveItems(tradeMap.receiveItems, botsByLoad, giveBot.id);

    // Build operations: decrement availableQuantity for APP items
    const decrementOps = tradeMap.receiveItems.map((item) =>
      this.prisma.itemDetails.update({
        where: { id: item.id },
        data: { availableQuantity: { decrement: item.quantity } },
      })
    );

    const netValue = giveItemsValue.minus(receiveItemsValue);

    // Execute transaction
    const result = await this.prisma.$transaction(async (tx) => {
      // Create trade
      const createdTrade = await tx.trade.create({
        data: {
          user: { connect: { id: userId } },
          userItemsValue: giveItemsValue,
          appItemsValue: receiveItemsValue,
          netValue: netValue,
        },
      });

      // Apply decrements
      for (const op of decrementOps) await op;

      // Create bot trades
      const botIdsInTrade = Object.keys(allocation).filter(
        (botId) => allocation[botId].appItems.length > 0 || botId === giveBot.id
      );

      // Prepare per-bot items

      const perBotItems = new Map<string, ItemInput[]>();

      for (const botId of botIdsInTrade) {
        perBotItems.set(botId, []);
      }

      // Add USER-give items to giveBot
      const userItems: ItemInput[] = tradeMap.giveItems.map((item) =>
        this.mapTradeMapEntryToTradeItem(item, TradeRole.USER)
      );
      const giveBotItems = perBotItems.get(giveBot.id);
      if (giveBotItems) giveBotItems.push(...userItems);

      // Add APP items per allocation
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
      const orderedBotIds = [giveBot.id, ...botIdsInTrade.filter((id) => id !== giveBot.id)];
      let order = 1;
      for (const botId of orderedBotIds) {
        const items = perBotItems.get(botId) || [];
        if (items.length === 0) continue;
        const bt = await tx.botTrade.create({
          data: {
            tradeId: createdTrade.id,
            botId: botId,
            executionOrder: order++,
          },
        });
        if (items.length > 0) {
          await tx.tradeItem.createMany({
            data: items.map((i) => ({ ...i, botTradeId: bt.id })),
          });
        }
      }

      // Build aggregated items for response
      const createdItems = await tx.tradeItem.findMany({
        where: { botTrade: { tradeId: createdTrade.id } },
        select: { id: true, quantity: true, itemDetailsId: true, tradeRole: true },
      });

      return {
        trade: { ...createdTrade, items: createdItems },
        tradeBot: giveBot as Pick<Bot, 'id' | 'name' | 'linkCode' | 'image'>,
      };
    });

    return result;
  }

  /**
   * Checks whether a user has an ongoing trade
   */
  private async hasOngoingTrade(userId: User['id']) {
    const trade = await this.prisma.trade.findFirst({
      where: {
        userId,
        status: TradeStatus.IN_PROGRESS,
        createdAt: {
          gt: subSeconds(new Date(), TRADE_VALIDITY_TIMEOUT),
        },
      },
    });

    return !!trade;
  }

  async createTrade(args: CreateTradeDto, userId: User['id'], userRoles: User['roles'] = []) {
    // If the user is banned, don't let them trade
    if (await this.userService.userIsBanned(userId))
      throw new BadRequestException('You are banned from trading for misconduct');

    // Check that trading has not been de-activated
    if (!userRoles.includes(Role.ADMIN) && !(await this.settingService.get('trade.active')))
      throw new ServiceUnavailableException(
        'Trading is currently unavailable. Please try again later.'
      );

    // Check that the user doesn't already have a trade ongoing
    if (await this.hasOngoingTrade(userId))
      throw new BadRequestException(
        'There is already a trade in progress. Cancel it to create a new trade'
      );

    const giveItemIds = args.giveItems.map((item) => item.id);
    const receiveItemIds = args.receiveItems.map((item) => item.id);

    // Ensure no item is both given and received
    const uniqueItems = new Set([...giveItemIds, ...receiveItemIds]);
    if (uniqueItems.size < giveItemIds.length + receiveItemIds.length)
      throw new BadRequestException('Cannot give and receive the same item in a trade');

    // Fetch item details
    const [giveTradeDetails, receiveTradeDetails] = await Promise.all([
      this.getItemDetails(giveItemIds),
      this.getItemDetails(receiveItemIds),
    ]);

    this.checkPricesExist(giveTradeDetails);
    this.checkPricesExist(receiveTradeDetails);

    // Map trade items with their details
    const tradeMap: TradeMap = {
      giveItems: this.mapTradeItems(args.giveItems, giveTradeDetails),
      receiveItems: this.mapTradeItems(args.receiveItems, receiveTradeDetails),
    };

    // Check that receiving items doesn't exceed the available quantity
    tradeMap.receiveItems.forEach((giveItem) => this.checkAvailability(giveItem));
    // Check that giving items would not exceed stock limits
    tradeMap.giveItems.forEach((receiveItem) => this.checkStockLimit(receiveItem));

    // The items they give us, they give to us at our buy price
    const giveItemsValue = this.getPositionValue(tradeMap.giveItems, 'buyPrice');
    // The items we give them, we give them at our sell price
    const receiveItemsValue = this.getPositionValue(tradeMap.receiveItems, 'sellPrice');
    // Check that the user has imported their inventory if the receiveItemsValue requires this.
    await this.checkInventoryImportQualification(receiveItemsValue, userId);
    // Positive if the items they give us are worth more than we give them, and vice versa
    const netTradeValue = giveItemsValue.minus(receiveItemsValue);

    // Get the user's site balance
    const siteBalance = await this.userService.getUserSiteBalance(userId);
    const siteBalanceAfterTrade = siteBalance.plus(netTradeValue);

    // If they can't pay for the trade
    if (siteBalanceAfterTrade.lessThan(0))
      throw new BadRequestException(
        `Insufficient site balance to complete trade. You need ${siteBalanceAfterTrade.absoluteValue()} more balance`
      );

    // Otherwise, they can pay for the trade - we're on
    const { trade, tradeBot } = await this.trade(
      tradeMap,
      userId,
      giveItemsValue,
      receiveItemsValue
    );

    return new TradeBotResponseDto(trade, tradeBot);
  }

  /**
   * For the given trade items and quantities, increment each items available quantity,
   * returning them to the available trading pool
   */
  async freeItemAvailibility(tradeItems: Pick<TradeMapEntry, 'id' | 'quantity'>[]) {
    // Increment up the available quantities
    await Promise.all(
      tradeItems.map(({ id, quantity }) =>
        this.prisma.itemDetails.update({
          where: {
            id,
          },
          data: {
            availableQuantity: {
              increment: quantity,
            },
          },
        })
      )
    );
  }

  async cancelTrades(
    trades: Prisma.TradeGetPayload<{ include: { botTrades: { include: { items: true } } } }>[],
    status: TradeStatus = TradeStatus.CANCELLED
  ) {
    // Cancel trades

    await this.prisma.trade.updateManyAndReturn({
      where: {
        id: {
          in: trades.map((trade) => trade.id),
        },
      },
      data: {
        status,
      },
    });

    // Return items back to the available pool
    this.freeItemAvailibility(
      trades.flatMap((trade) =>
        trade.botTrades
          // Return items back to the available pool if the bot trade is not completed
          .flatMap((bt) => (bt.status !== BotTradeStatus.COMPLETED ? bt.items : []))
          .filter((item) => item.tradeRole === TradeRole.APP)
          .map((item) => ({ id: item.itemDetailsId, quantity: item.quantity }))
      )
    );
  }

  /**
   * Cancel all ongoing trades for a given user
   */
  async cancelOngoingTrades(userId: User['id']) {
    const ongoingTrades = await this.prisma.trade.findMany({
      where: {
        userId: userId,
        status: TradeStatus.IN_PROGRESS,
        createdAt: {
          gt: subSeconds(new Date(), TRADE_VALIDITY_TIMEOUT),
        },
      },
      include: {
        botTrades: {
          include: { items: true },
        },
      },
    });

    this.cancelTrades(ongoingTrades);
  }

  /**
   * Get a user's trade. A user can only access their own trades.
   */
  async getUserTrade(tradeId: Trade['id'], userId: User['id']) {
    try {
      const trade = await this.prisma.trade.findFirstOrThrow({
        where: {
          id: tradeId,
          userId,
        },
        include: {
          botTrades: { include: { items: true } },
        },
      });

      const items = trade.botTrades.flatMap((bt) => bt.items);
      return {
        id: trade.id,
        userId: trade.userId,
        status: trade.status,
        createdAt: trade.createdAt,
        items,
      };
    } catch (e) {
      throw new BadRequestException('Could not find trade');
    }
  }

  /**
   * Get all past trades for a user.
   */
  async getUserPastTrades(userId: User['id']) {
    try {
      const trades = await this.prisma.trade.findMany({
        where: {
          userId,
          status: { not: TradeStatus.IN_PROGRESS },
        },
        include: {
          botTrades: { include: { items: true } },
        },
      });
      return trades.map((t) => ({
        id: t.id,
        userId: t.userId,
        status: t.status,
        createdAt: t.createdAt,
        items: t.botTrades.flatMap((bt) => bt.items),
      }));
    } catch (e) {
      throw new BadRequestException('Could not get user trades');
    }
  }

  /**
   * Get active trade for a given user
   */
  async getUserActiveTrade(userId: User['id']) {
    const trade = await this.prisma.trade.findFirst({
      where: {
        userId,
        status: TradeStatus.IN_PROGRESS,
        createdAt: {
          gt: subSeconds(new Date(), TRADE_VALIDITY_TIMEOUT),
        },
      },
      include: {
        botTrades: {
          include: {
            items: true,
            bot: {
              select: { id: true, name: true, linkCode: true, image: true },
            },
          },
          orderBy: { executionOrder: 'asc' },
        },
      },
    });
    if (!trade) {
      throw new NotFoundException('Invalid trade');
    }

    const allItems = trade.botTrades.flatMap((bt) => bt.items);
    const tradeForResponse = {
      id: trade.id,
      userId: trade.userId,
      status: trade.status,
      createdAt: trade.createdAt,
      items: allItems.map((i) => ({
        id: i.id,
        quantity: i.quantity,
        itemDetailsId: i.itemDetailsId,
        tradeRole: i.tradeRole,
      })),
    };

    const firstBot = trade.botTrades[0]?.bot;
    if (!firstBot) throw new NotFoundException('No bot assigned to trade');

    return new TradeBotResponseDto(tradeForResponse, firstBot);
  }

  /**
   * Get a bot for a trade
   */
  async getBotForTrade() {
    try {
      return await this.prisma.bot.findFirstOrThrow({
        select: {
          name: true,
          id: true,
          linkCode: true,
          image: true,
        },
      });
    } catch (e) {
      throw new InternalServerErrorException('No bots available to trade with');
    }
  }

  /**
   * Require the user to import their inventory first in order to create a trade if it is greater than or equal to a given value.
   */
  private async checkInventoryImportQualification(receiveItemsValue: Decimal, userId: User['id']) {
    if (
      receiveItemsValue.greaterThanOrEqualTo(Decimal(INVENTORY_VERIFY_THRESHOLD)) &&
      !(await this.userService.userHasImportedInventory(userId))
    )
      throw new BadRequestException('Import your inventory first to continue with this trade');
  }
}
