import type { Price } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import { DecimalTransform } from "../../decorators/decimal-transform.decorator";
import { ItemDetailsResponseDto } from "./item-details-response.dto";

export class ItemDetailsQuantityResponseDto extends ItemDetailsResponseDto {
  @Expose()
  appAvailableQuantity: number;

  @Expose()
  userAvailableQuantity: number;

  @Expose()
  @DecimalTransform()
  priceChange24h: Price["marketPrice"] | null;
}
