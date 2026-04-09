import type { ItemDetails } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import { PriceResponseDto } from "../price/price-response.dto";

export class TrendingItemDto {
  @Expose()
  id: ItemDetails["id"];

  @Expose()
  displayName: ItemDetails["displayName"];

  @Expose()
  image: ItemDetails["image"];

  @Expose()
  @Type(() => PriceResponseDto)
  currentPrice: PriceResponseDto;

  @Expose()
  volume: number;
}

export class TrendingItemsResponseDto {
  @Expose()
  refreshedAt: Date | null;

  @Expose()
  @Type(() => TrendingItemDto)
  items: TrendingItemDto[];
}
