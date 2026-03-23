import type { ItemDetails } from "@bloxswaps/database";

export class UpdateItemManualPriceRequestDto {
  manualPrice: ItemDetails["manualPrice"];
}
