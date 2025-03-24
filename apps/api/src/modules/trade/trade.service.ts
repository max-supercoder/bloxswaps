import { BadRequestException, Injectable, InternalServerErrorException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTradeDto, TradeItemDto } from './dto/create-trade.dto';
import { Prisma, TradeRole, TradeStatus, User } from '@bloxswaps/database';
import { Decimal } from '@bloxswaps/database/generated/client/runtime/library';
import { subSeconds } from 'date-fns';
import { TRADE_VALIDITY_TIMEOUT } from 'src/constants/trade.constants';

type PricedItemDetails = Prisma.ItemDetailsGetPayload<{ include: { prices: true } }>;

type TradeMapEntry = TradeItemDto & {
  itemDetails: PricedItemDetails;
};

type TradeMap = { giveItems: TradeMapEntry[]; receiveItems: TradeMapEntry[] };

@Injectable()
export class TradeService {
  constructor(private prisma: PrismaService) {}

  private async getItemDetails(itemIds: string[]) {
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

  private checkPricesExist(itemDetails: PricedItemDetails[]) {
    itemDetails.forEach((itemDetail) => {
      if (!itemDetail.prices.length) {
        throw new BadRequestException(
          `Could not fulfill trade because a price does not exist for ${itemDetail.displayName} (${itemDetail.type})`
        );
      }
    });
  }

  private mapTradeItems(
    tradeItems: TradeItemDto[],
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

  private checkAvailability({ quantity, itemDetails }: TradeMapEntry) {
    if (quantity > itemDetails.availableQuantity) {
      throw new BadRequestException(
        `An insufficient quantity of ${itemDetails.displayName} (${itemDetails.type}) are available to fulfill your trade. There are currently ${itemDetails.availableQuantity} available`
      );
    }
  }

  private checkStockLimit({ quantity, itemDetails }: TradeMapEntry) {
    if (quantity + itemDetails.totalQuantity > itemDetails.stockLimit) {
      throw new BadRequestException(
        `Stock limit exceeded. A maximum of ${Math.max(0, itemDetails.stockLimit - itemDetails.totalQuantity)} ${itemDetails.displayName} (${itemDetails.type}) are currently being accepted in trades`
      );
    }
  }

  private getPositionValue(items: TradeMapEntry[], price: 'buyPrice' | 'sellPrice') {
    return items.reduce<Decimal>(
      (accumulator, { quantity, itemDetails }) =>
        accumulator.plus(itemDetails.prices[0][price].times(quantity)),
      new Decimal(0)
    );
  }

  private async getUserSiteBalance(userId: string) {
    try {
      const user = await this.prisma.user.findUniqueOrThrow({
        where: {
          id: userId,
        },
      });

      return user.siteBalance;
    } catch (e) {
      throw new InternalServerErrorException('Could not get user site balance');
    }
  }

  private mapTradeMapEntryToTradeItem({ quantity, itemDetails }: TradeMapEntry) {
    return {
      quantity,
      tradeRole: TradeRole.GIVE,
      itemDetailsId: itemDetails.id,
      priceId: itemDetails.prices[0].id,
    };
  }

  private async trade(tradeMap: TradeMap, siteBalanceAfterTrade: Decimal, user: User) {
    return await this.prisma.$transaction([
      // Reduce the available quantity of the items that the user is receiving from us
      // Can't yet update the total quantities of any items, or increase the available quantities
      // of the items we are receiving, because we don't have them in our inventory yet
      // This is reversed if the trade is cancelled.
      // We keep available quantity separate from actual quantity because we don't want to accept
      // trades that would put our actual quantity over the stock limit because of lower available quantity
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
              id: user.id,
            },
          },
          items: {
            createMany: {
              data: [
                ...tradeMap.giveItems.map(this.mapTradeMapEntryToTradeItem),
                ...tradeMap.receiveItems.map(this.mapTradeMapEntryToTradeItem),
              ],
            },
          },
        },
      }),
    ]);
  }

  private async userHasExistingTrade(user: User) {
    const trade = await this.prisma.trade.findFirst({
      where: {
        userId: user.id,
        status: TradeStatus.IN_PROGRESS,
        createdAt: {
          gt: subSeconds(new Date(), TRADE_VALIDITY_TIMEOUT),
        },
      },
    });

    return !!trade;
  }

  async createTrade(args: CreateTradeDto, user: User) {
    // Check that the user doesn't already have a trade ongoing
    if (await this.userHasExistingTrade(user)) {
      throw new BadRequestException(
        'There is already a trade in progress. Cancel it to create a new trade'
      );
    }

    const giveItemIds = args.giveItems.map((item) => item.id);
    const receiveItemIds = args.receiveItems.map((item) => item.id);

    // Ensure no item is both given and received
    const uniqueItems = new Set([...giveItemIds, ...receiveItemIds]);
    if (uniqueItems.size < giveItemIds.length + receiveItemIds.length) {
      throw new BadRequestException('Cannot give and receive the same item in a trade');
    }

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

    // Positive if the items they give us are worth more than we give them, and vice versa
    const netTradeValue = giveItemsValue.minus(receiveItemsValue);

    // Get the user's site balance
    const siteBalance = await this.getUserSiteBalance(user.id);

    // Get the users site balance if the trade executed
    const siteBalanceAfterTrade = siteBalance.plus(netTradeValue);

    // If they can't pay for the trade
    if (siteBalanceAfterTrade.lessThan(0)) {
      throw new BadRequestException(
        `Insufficient site balance to complete trade. You need ${siteBalanceAfterTrade.absoluteValue()} more balance`
      );
    } else {
      // Otherwise, they can pay for the trade - we're on
      await this.trade(tradeMap, siteBalanceAfterTrade, user);
      console.log(
        `Traded ${JSON.stringify(tradeMap)} with a total net trade value of ${netTradeValue}. Users' balance after the clears will be ${siteBalanceAfterTrade}`
      );
      return;
    }
  }
}
