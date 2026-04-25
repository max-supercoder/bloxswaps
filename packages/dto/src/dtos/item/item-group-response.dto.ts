import type { ItemGroup } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";

@Expose()
export class ItemGroupSummaryDto implements Partial<ItemGroup> {
  @Expose()
  id: ItemGroup["id"];

  @Expose()
  name: ItemGroup["name"];

  @Expose()
  type: ItemGroup["type"];

  @Expose()
  isPublic: ItemGroup["isPublic"];
}

@Expose()
export class RelatedItemDto {
  @Expose()
  item: {
    id: string;
    inGameName: string;
    displayName: string;
    rarity: string;
    type: string;
    image: string;
    chroma: boolean;
    year: number | null;
  };

  @Expose()
  @Type(() => ItemGroupSummaryDto)
  groups: ItemGroupSummaryDto[];
}
