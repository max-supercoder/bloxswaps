import type { UserInventory } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import { ItemDetailsResponseDto } from "../item/item-details-response.dto";

export class InventoryItemDetailsResponseDto
  extends ItemDetailsResponseDto
  implements Partial<UserInventory>
{
  @Expose()
  userQuantity: UserInventory["quantity"];
}
