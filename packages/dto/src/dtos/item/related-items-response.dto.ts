import { Expose, Type } from "class-transformer";
import { ItemGroupMetadataResponseDto } from "./item-group-metadata-response.dto";
import { ItemWithGroupsResponseDto } from "./item-with-groups-response.dto";

export class RelatedItemsResponseDto {
  @Expose()
  @Type(() => ItemGroupMetadataResponseDto)
  groups: ItemGroupMetadataResponseDto[];

  @Expose()
  @Type(() => ItemWithGroupsResponseDto)
  items: ItemWithGroupsResponseDto[];
}
