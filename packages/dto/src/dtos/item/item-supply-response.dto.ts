import { Expose } from "class-transformer";
import { ItemDetailsResponseDto } from "./item-details-response.dto";

export class ItemSupplyResponseDto extends ItemDetailsResponseDto {
  // Total units across every import (public and private profiles)
  @Expose()
  circulatingSupply: number;

  // Distinct owners across every import (public and private profiles)
  @Expose()
  holderCount: number;
}
