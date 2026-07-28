import { Expose } from "class-transformer";

export class StockHistorySummaryResponseDto {
  /** Share of the window with nothing sellable (`appAvailableQuantity = 0`), 0-1. */
  @Expose()
  stockedOutRatio: number;

  /** Share of the window with no room to buy (`userAvailableQuantity = 0`), 0-1. */
  @Expose()
  saturatedRatio: number;

  /** Time-weighted mean of `(stockLimit - userAvailableQuantity) / stockLimit`, 0-1. */
  @Expose()
  avgFillRatio: number;
}
