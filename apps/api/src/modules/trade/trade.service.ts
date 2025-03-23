import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTradeDto, TradeItemDto } from './dto/create-trade.dto';
import { Prisma } from '@bloxswaps/database';
import { Decimal } from '@bloxswaps/database/generated/client/runtime/library';

type PricedItemDetails = Prisma.ItemDetailsGetPayload<{ include: { prices: true } }>;

type TradeMapEntry = TradeItemDto & {
  itemDetails: PricedItemDetails;
};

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
        `An insufficient quantity of ${itemDetails.displayName} are available to fulfill your trade. There are currently ${itemDetails.availableQuantity} available`
      );
    }
  }

  private checkStockLimit({ quantity, itemDetails }: TradeMapEntry) {
    if (quantity + itemDetails.totalQuantity > itemDetails.stockLimit) {
      throw new BadRequestException(
        `Stock limit exceeded. A maximum of ${itemDetails.stockLimit - itemDetails.totalQuantity} ${itemDetails.displayName} are currently being accepted in trades`
      );
    }
  }

  private getPositionValue(items: TradeMapEntry[], price: 'buyPrice' | 'sellPrice') {
    return items.reduce<Decimal>(
      (accumulator, { quantity, itemDetails }) =>
        accumulator.plus(quantity * itemDetails.prices[price]),
      new Decimal(0)
    );
  }

  async createTrade(createTradeDto: CreateTradeDto) {
    const giveItemIds = createTradeDto.giveItems.map((item) => item.id);
    const receiveItemIds = createTradeDto.receiveItems.map((item) => item.id);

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

    // Map trade items with their details
    const tradeMap = {
      giveItems: this.mapTradeItems(createTradeDto.giveItems, giveTradeDetails),
      receiveItems: this.mapTradeItems(createTradeDto.receiveItems, receiveTradeDetails),
    };

    // Check that receiving items doesn't exceed the available quantity
    tradeMap.receiveItems.forEach((giveItem) => this.checkAvailability(giveItem));

    // Check that giving items would not exceed stock limits
    tradeMap.giveItems.forEach((receiveItem) => this.checkStockLimit(receiveItem));

    // The items they give us, they give to us at our buy price
    const giveItemsValue = this.getPositionValue(tradeMap.giveItems, 'buyPrice');
    // The items we give them, we give them at our sell price
    const receiveItemsValue = this.getPositionValue(tradeMap.receiveItems, 'sellPrice');

    const netTradeValue = giveItemsValue.minus(receiveItemsValue);
  }
}
