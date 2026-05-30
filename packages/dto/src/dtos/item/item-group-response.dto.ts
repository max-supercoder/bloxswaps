import type { ItemDetails } from "@bloxswaps/database";
import { Expose, Transform, Type } from "class-transformer";
import { ItemDetailsResponseDto } from "./item-details-response.dto";
import { ItemGroupMetadataResponseDto } from "./item-group-metadata-response.dto";

export class ItemGroupResponseDto extends ItemGroupMetadataResponseDto {
  @Expose()
  @Type(() => ItemDetailsResponseDto)
  @Transform(
    ({ obj }) =>
      obj.itemGroupMembers
        ? obj.itemGroupMembers.map(
            (m: { itemDetails: ItemDetails }) => m.itemDetails,
          )
        : undefined,
    {
      toClassOnly: true,
    },
  )
  items: ItemDetailsResponseDto[];
}
