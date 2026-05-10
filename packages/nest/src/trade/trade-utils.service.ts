import type { ItemDetails } from "@bloxswaps/database";
import { Injectable } from "@nestjs/common";

type TradeWithItemDetails = {
  botTrades: {
    items: { itemDetailsId: string; itemDetails: ItemDetails }[];
  }[];
};

@Injectable()
export class TradeUtilsService {
  /**
   * Distinct itemDetails across all bot trades — the same item can appear in
   * multiple bot trades within a trade, so dedupe by itemDetailsId.
   */
  getTradeItemDetails(trade: TradeWithItemDetails): ItemDetails[] {
    return [
      ...new Map(
        trade.botTrades.flatMap((bt) =>
          bt.items.map((i) => [i.itemDetailsId, i.itemDetails] as const),
        ),
      ).values(),
    ];
  }
}
