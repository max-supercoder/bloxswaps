import { ItemDetails, TradeRole } from "@bloxswaps/database";
import { CreateTradeRequestDto } from "@bloxswaps/dto";
import { BadRequestException, Injectable } from "@nestjs/common";
import { Decimal } from "@prisma/client/runtime/library";
import { PrismaService } from "../../prisma/prisma.service";
import { TradeStep } from "../trade.step";
import {
  EnrichedTradeInput,
  PricedItemDetails,
  TradeStepContext,
  TradeValues,
} from "../trade.types";

@Injectable()
export class EnrichInputStep extends TradeStep<
  CreateTradeRequestDto,
  EnrichedTradeInput
> {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async execute(
    input: CreateTradeRequestDto,
    _context: TradeStepContext,
  ): Promise<EnrichedTradeInput> {
    const itemDetailsIds = input.items.map((item) => item.itemDetailsId);
    const itemsWithPrice = await this.getItemDetailsWithPrice(itemDetailsIds);
    const detailsById = new Map(itemsWithPrice.map((item) => [item.id, item]));

    const items = this.buildEnrichedItems(input.items, detailsById);
    this.checkAllItemsPriced(itemsWithPrice);
    const values = this.getTradeValues(items);

    return { items, values };
  }

  /**
   * Get the item details and most recent price for the given item ids
   */
  private async getItemDetailsWithPrice(itemIds: ItemDetails["id"][]) {
    return await this.prisma.itemDetails.findMany({
      where: { id: { in: itemIds } },
      include: {
        prices: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });
  }

  /**
   * Pair each input item with its details from the lookup. Throws with one
   * error per item that wasn't found in the DB.
   */
  private buildEnrichedItems(
    inputItems: CreateTradeRequestDto["items"],
    detailsById: Map<ItemDetails["id"], PricedItemDetails>,
  ): EnrichedTradeInput["items"] {
    const missing: ItemDetails["id"][] = []; // Items for which we don't find an itemDetails row
    const enriched: EnrichedTradeInput["items"] = [];

    inputItems.forEach((inputItem) => {
      const itemDetails = detailsById.get(inputItem.itemDetailsId);
      if (itemDetails) enriched.push({ ...inputItem, itemDetails });
      else missing.push(inputItem.itemDetailsId);
    });

    if (missing.length)
      throw new BadRequestException({
        message: missing.map((id) => `Item not found: ${id}`),
      });

    return enriched;
  }

  /**
   * Throws with one error per item that has no price
   */
  private checkAllItemsPriced(itemDetails: PricedItemDetails[]) {
    const unpriced = itemDetails.filter((item) => !item.prices.length);
    if (unpriced.length)
      throw new BadRequestException({
        message: unpriced.map(
          (item) => `No price exists for ${item.displayName} (${item.type})`,
        ),
      });
  }

  /**
   * Calculate trade position values
   */
  private getTradeValues(items: EnrichedTradeInput["items"]): TradeValues {
    const itemValues = {
      [TradeRole.APP]: new Decimal(0),
      [TradeRole.USER]: new Decimal(0),
    };

    items.forEach((item) => {
      const priceField =
        item.tradeRole === TradeRole.USER ? "buyPrice" : "sellPrice";
      itemValues[item.tradeRole] = itemValues[item.tradeRole].plus(
        item.itemDetails.prices[0][priceField].times(item.quantity),
      );
    });

    return {
      netValue: itemValues[TradeRole.USER].minus(itemValues[TradeRole.APP]),
      userItemsValue: itemValues[TradeRole.USER],
      appItemsValue: itemValues[TradeRole.APP],
    };
  }
}
