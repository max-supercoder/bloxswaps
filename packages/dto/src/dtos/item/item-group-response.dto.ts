import { Expose, Type } from "class-transformer";
import { ItemDetailsResponseDto } from "./item-details-response.dto";
import { ItemGroupMetadataResponseDto } from "./item-group-metadata-response.dto";

export class ItemGroupResponseDto extends ItemGroupMetadataResponseDto {
  @Expose()
  @Type(() => ItemDetailsResponseDto)
  items: ItemDetailsResponseDto[];
}
