import type { UserInventory } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import { ItemHolderUserResponseDto } from "./item-holder-user-response.dto";

export class ItemHolderResponseDto {
  @Expose()
  quantity: UserInventory["quantity"];

  @Expose()
  @Type(() => ItemHolderUserResponseDto)
  user: ItemHolderUserResponseDto;
}
