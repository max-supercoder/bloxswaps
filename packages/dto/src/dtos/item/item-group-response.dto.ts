import { Expose, Transform, Type } from "class-transformer";
import { ItemDetailsResponseDto } from "./item-details-response.dto";
import { ItemGroupMetadataResponseDto } from "./item-group-metadata-response.dto";

export class ItemGroupResponseDto extends ItemGroupMetadataResponseDto {
  @Expose()
  @Type(() => ItemDetailsResponseDto)
  @Transform(
    ({ obj }) =>
      obj.itemGroupMembers.map((m: { itemDetails: unknown }) => m.itemDetails),
    { toClassOnly: true },
  )
  items: ItemDetailsResponseDto[];
}
