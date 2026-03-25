import type { ItemDetails, Price } from "@bloxswaps/database";
import { Expose, Transform, Type } from "class-transformer";
import { PriceResponseDto } from "../price/price-response.dto";
@Expose()
export class ItemDetailsResponseDto implements Partial<ItemDetails> {
  @Type(() => PriceResponseDto)
  prices: Price[];

  @Expose()
  id: ItemDetails["id"];

  @Expose()
  availableQuantity: ItemDetails["availableQuantity"];

  @Expose()
  totalQuantity: ItemDetails["totalQuantity"];

  @Expose()
  image: ItemDetails["image"];

  @Expose()
  displayName: ItemDetails["displayName"];

  @Expose()
  chroma: ItemDetails["chroma"];

  @Expose()
  rarity: ItemDetails["rarity"];

  @Expose()
  type: ItemDetails["type"];

  @Expose()
  stockLimit: ItemDetails["stockLimit"];

  @Expose()
  manualPrice: ItemDetails["manualPrice"];

  @Expose()
  @Type(() => PriceResponseDto)
  // This way because in classToPlain call in interceptor price has value
  // from previous plainToClass call
  @Transform(
    ({ value, obj }) => value || (obj.prices ? obj.prices[0] : undefined),
  )
  currentPrices: PriceResponseDto;
}
