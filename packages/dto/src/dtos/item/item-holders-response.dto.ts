import { Expose, Type } from "class-transformer";
import { ItemHolderResponseDto } from "./item-holder-response.dto";

export class ItemHoldersResponseDto {
  // Total units across every import (public and private profiles)
  @Expose()
  circulatingSupply: number;

  // Distinct owners across every import (public and private profiles)
  @Expose()
  holderCount: number;

  @Expose()
  @Type(() => ItemHolderResponseDto)
  holders: ItemHolderResponseDto[];
}
