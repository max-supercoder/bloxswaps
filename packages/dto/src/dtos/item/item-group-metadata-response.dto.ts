import type { ItemGroup } from "@bloxswaps/database";
import { Expose } from "class-transformer";

export class ItemGroupMetadataResponseDto implements Partial<ItemGroup> {
  @Expose()
  id: ItemGroup["id"];

  @Expose()
  name: ItemGroup["name"];

  @Expose()
  type: ItemGroup["type"];

  @Expose()
  isPublic: ItemGroup["isPublic"];
}
