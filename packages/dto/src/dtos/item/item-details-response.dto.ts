import type { Price } from "@bloxswaps/database";
import { Expose, Transform, Type } from "class-transformer";
import { PriceResponseDto } from "../price/price-response.dto";
import { ItemDetailsBaseResponseDto } from "./item-details-base-response.dto";

@Expose()
export class ItemDetailsResponseDto extends ItemDetailsBaseResponseDto {
  @Expose()
  slug: string;

  @Type(() => PriceResponseDto)
  prices: Price[];

  @Expose()
  @Type(() => PriceResponseDto)
  // This way because in classToPlain call in interceptor price has value
  // from previous plainToClass call
  @Transform(
    ({ value, obj }) => value || (obj.prices ? obj.prices[0] : undefined),
  )
  currentPrices: PriceResponseDto;
}
