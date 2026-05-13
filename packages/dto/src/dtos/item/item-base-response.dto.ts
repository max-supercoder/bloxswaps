import type { ItemDetails } from "@bloxswaps/database";
import { Expose } from "class-transformer";

@Expose()
export class ItemBaseResponseDto implements Partial<ItemDetails> {
  @Expose()
  id: ItemDetails["id"];

  @Expose()
  availableQuantity: ItemDetails["availableQuantity"];

  @Expose()
  totalQuantity: ItemDetails["totalQuantity"];

  @Expose()
  image: ItemDetails["image"];

  @Expose()
  displayName: ItemDetails["displayName"];

  @Expose()
  chroma: ItemDetails["chroma"];

  @Expose()
  rarity: ItemDetails["rarity"];

  @Expose()
  type: ItemDetails["type"];

  @Expose()
  stockLimit: ItemDetails["stockLimit"];

  @Expose()
  manualPrice: ItemDetails["manualPrice"];

  @Expose()
  year: ItemDetails["year"];
}
