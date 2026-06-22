import type { ItemDetails } from "@bloxswaps/database";
import { Expose } from "class-transformer";

@Expose()
export class ItemDetailsBaseResponseDto
  implements Omit<ItemDetails, "inGameName" | "assetId">
{
  @Expose()
  id: ItemDetails["id"];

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
  manualPrice: ItemDetails["manualPrice"];

  @Expose()
  stockLimit: ItemDetails["stockLimit"];

  @Expose()
  year: ItemDetails["year"];
}
