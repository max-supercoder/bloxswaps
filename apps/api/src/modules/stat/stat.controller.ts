import {
  DaysRangeQueryDto,
  HomepageStatsResponseDto,
  ItemDetailsResponseDto,
  PriceHistoryPointResponseDto,
  PricePredictionResponseDto,
  TradeVolumePointResponseDto,
  TrendingItemResponseDto,
} from "@bloxswaps/dto";
import {
  Controller,
  Get,
  Param,
  Query,
  SerializeOptions,
  ValidationPipe,
} from "@nestjs/common";
import { Public } from "../auth/public.decorator";
import { StatService } from "./stat.service";

@Public()
@Controller("stats")
export class StatController {
  constructor(private statService: StatService) {}

  @Get("top-items")
  @SerializeOptions({ type: ItemDetailsResponseDto })
  async getTopItems() {
    return await this.statService.getTopItems();
  }

  @Get("trending-items")
  @SerializeOptions({ type: TrendingItemResponseDto })
  async getTrendingItems() {
    return await this.statService.getTrendingItems();
  }

  @Get("homepage")
  @SerializeOptions({ type: HomepageStatsResponseDto })
  async getHomepageStats() {
    return await this.statService.getHomePageStats();
  }

  @Get("items/:itemDetailsId/price-history")
  @SerializeOptions({ type: PriceHistoryPointResponseDto })
  async getPriceHistory(
    @Param("itemDetailsId") itemDetailsId: string,
    @Query(new ValidationPipe({ transform: true })) query: DaysRangeQueryDto,
  ) {
    return await this.statService.getPriceHistory(
      itemDetailsId,
      query.days ?? 30,
    );
  }

  @Get("items/:itemDetailsId/trade-volume")
  @SerializeOptions({ type: TradeVolumePointResponseDto })
  async getTradeVolume(
    @Param("itemDetailsId") itemDetailsId: string,
    @Query(new ValidationPipe({ transform: true })) query: DaysRangeQueryDto,
  ) {
    return await this.statService.getTradeVolume(
      itemDetailsId,
      query.days ?? 30,
    );
  }

  @Get("items/:itemDetailsId/price-prediction")
  @SerializeOptions({ type: PricePredictionResponseDto })
  async getPricePrediction(@Param("itemDetailsId") itemDetailsId: string) {
    return await this.statService.getPricePrediction(itemDetailsId);
  }
}
