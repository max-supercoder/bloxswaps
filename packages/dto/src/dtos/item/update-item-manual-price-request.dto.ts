import type { ItemDetails } from "@bloxswaps/database";
import { IsBoolean } from "class-validator";

export class UpdateItemManualPriceRequestDto {
  @IsBoolean()
  manualPrice: ItemDetails["manualPrice"];
}
