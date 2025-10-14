import { PrismaService } from '../prisma/prisma.service';
import { CreateTradeDto, TradeBotResponseDto, TradeItemRequestDto } from '@bloxswaps/dto';
import {
  Bot,
  ItemDetails,
  Prisma,
  Role,
  Trade,
  TradeRole,
  TradeStatus,
  User,
} from '@bloxswaps/database';
import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { subSeconds } from 'date-fns';
import { INVENTORY_VERIFY_THRESHOLD, TRADE_VALIDITY_TIMEOUT } from 'src/constants/trade.constants';
import { PricedItemDetails, TradeMap, TradeMapEntry } from 'src/common/types/trade.types';
import { UserService } from '../user/user.service';
import { Decimal } from 'decimal.js';
import { SettingService } from '../setting/setting.service';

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
   * Updates item available quantities, creates a new trade object
   */
  private async trade(tradeMap: TradeMap, userId: User['id']) {
    try {
      const transactionResults = await this.prisma.$transaction([
        /* Reduce the available quantity of the items that the user is receiving from us
         Can't yet update the total quantities of any items, or increase the available quantities
         of the items we are receiving, because we don't have them in our inventory yet
         This is reversed if the trade is cancelled.
         We keep available quantity separate from actual quantity because we don't want to accept
         trades that would put our actual quantity over the stock limit because of lower available quantity */
        ...tradeMap.receiveItems.map((item) =>
          this.prisma.itemDetails.update({
            where: { id: item.id },
            data: { availableQuantity: { decrement: item.quantity } },
          })
        ),

        // Create the new trade object
        this.prisma.trade.create({
          data: {
            user: {
              connect: {
                id: userId,
              },
            },
            items: {
              createMany: {
                data: [
                  ...tradeMap.giveItems.map((item) =>
                    this.mapTradeMapEntryToTradeItem(item, TradeRole.GIVE)
                  ),
                  ...tradeMap.receiveItems.map((item) =>
                    this.mapTradeMapEntryToTradeItem(item, TradeRole.RECEIVE)
                  ),
                ],
              },
            },
          },
          include: {
            items: true,
          },
        }),

        // Get the bot for the user to trade with
        this.prisma.bot.findFirstOrThrow(),
      ]);

      return {
        trade: transactionResults.at(-2) as Prisma.TradeGetPayload<{ include: { items: true } }>,
        tradeBot: transactionResults.at(-1) as Bot,
      };
    } catch {
      throw new InternalServerErrorException('No bots available to trade with');
    }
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
    const { trade, tradeBot } = await this.trade(tradeMap, userId);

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

  async cancelTrades(trades: Prisma.TradeGetPayload<{ include: { items: true } }>[]) {
    // Cancel trades
    await this.prisma.trade.updateManyAndReturn({
      where: {
        id: {
          in: trades.map((trade) => trade.id),
        },
      },
      data: {
        status: TradeStatus.CANCELLED,
      },
    });

    // Return items back to the available pool
    this.freeItemAvailibility(
      trades.flatMap((trade) =>
        trade.items
          .filter((item) => item.tradeRole === TradeRole.RECEIVE)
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
        items: true,
      },
    });

    // Cancel all ongoing trades, should only be one but cancel all to be safe
    this.cancelTrades(ongoingTrades);
  }

  /**
   * Get a user's trade. A user can only access their own trades.
   */
  async getUserTrade(tradeId: Trade['id'], userId: User['id']) {
    try {
      return await this.prisma.trade.findFirstOrThrow({
        where: {
          id: tradeId,
          userId,
        },
        include: {
          items: true,
        },
      });
    } catch (e) {
      throw new BadRequestException('Could not find trade');
    }
  }

  /**
   * Get all past trades for a user.
   */
  async getUserPastTrades(userId: User['id']) {
    try {
      return await this.prisma.trade.findMany({
        where: {
          userId,
          status: { not: TradeStatus.IN_PROGRESS },
        },
        include: {
          items: true,
        },
      });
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
        items: true,
      },
    });
    if (!trade) {
      throw new NotFoundException('Invalid trade');
    }

    const tradeBot = await this.getBotForTrade();

    return new TradeBotResponseDto(trade, tradeBot);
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
