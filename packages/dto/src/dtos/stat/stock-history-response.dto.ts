import { Expose, Type } from "class-transformer";
import { StockHistoryPointResponseDto } from "./stock-history-point-response.dto";
import { StockHistorySummaryResponseDto } from "./stock-history-summary-response.dto";

export class StockHistoryResponseDto {
  @Expose()
  @Type(() => StockHistorySummaryResponseDto)
  summary: StockHistorySummaryResponseDto;

  @Expose()
  @Type(() => StockHistoryPointResponseDto)
  points: StockHistoryPointResponseDto[];
}
