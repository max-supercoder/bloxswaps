import type { ItemDetails } from "@bloxswaps/database";
import { IsInt, Min } from "class-validator";

export class UpdateItemStockLimitRequestDto {
  @IsInt()
  @Min(0)
  stockLimit: ItemDetails["stockLimit"];
}
