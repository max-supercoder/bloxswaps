import type { ItemDetails } from "@bloxswaps/database";
import { Expose } from "class-transformer";

export class ItemQuantityMessageDto {
  @Expose()
  itemDetailsId: ItemDetails["id"];

  @Expose()
  userAvailableQuantity: number;

  @Expose()
  appAvailableQuantity: number;
}
