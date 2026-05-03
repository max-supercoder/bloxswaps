import { Injectable } from "@nestjs/common";
import { TradeWithBotTrades } from "./trade.types";

@Injectable()
export class TradeUtilsService {
  /**
   * Unique itemDetails IDs touched by a trade across all of its bot trades.
   */
  getTradeItemDetailsIds(trade: TradeWithBotTrades): string[] {
    return [
      ...new Set(
        trade.botTrades.flatMap((bt) =>
          bt.items.map((item) => item.itemDetailsId),
        ),
      ),
    ];
  }
}
