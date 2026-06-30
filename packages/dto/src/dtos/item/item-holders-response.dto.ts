import type { UserInventory } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import { ItemHolderResponseDto } from "./item-holder-response.dto";

export class ItemHoldersResponseDto {
  @Expose()
  circulatingSupply: UserInventory["quantity"];

  @Expose()
  holderCount: number;

  // Public profiles only and capped, so holders.length can be below holderCount
  @Expose()
  @Type(() => ItemHolderResponseDto)
  holders: ItemHolderResponseDto[];
}
