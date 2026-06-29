import type { Price, UserInventory } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import { DecimalTransform } from "../../decorators/decimal-transform.decorator";
import { ItemDetailsResponseDto } from "./item-details-response.dto";

export class ValueSheetItemResponseDto extends ItemDetailsResponseDto {
  @Expose()
  circulatingSupply: UserInventory["quantity"];

  @Expose()
  holderCount: number;

  @Expose()
  @DecimalTransform()
  priceChange24h: Price["marketPrice"] | null;
}
