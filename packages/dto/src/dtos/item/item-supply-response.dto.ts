import type { UserInventory } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import { ItemDetailsResponseDto } from "./item-details-response.dto";

export class ItemSupplyResponseDto extends ItemDetailsResponseDto {
  @Expose()
  circulatingSupply: UserInventory["quantity"];

  @Expose()
  holderCount: number;
}
