import { Expose } from "class-transformer";
import { ItemDetailsResponseDto } from "./item-details-response.dto";

export class ItemDetailsQuantityResponseDto extends ItemDetailsResponseDto {
  @Expose()
  appAvailableQuantity: number;

  @Expose()
  userAvailableQuantity: number;

  @Expose()
  slug: string;
}
