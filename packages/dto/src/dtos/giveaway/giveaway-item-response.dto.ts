import { Expose, Type } from "class-transformer";
import { ItemDetailsResponseDto } from "../item/item-details-response.dto";
import { GiveawayItemRequestDto } from "./giveaway-item-request.dto";

export class GiveawayItemResponseDto extends GiveawayItemRequestDto {
  @Expose()
  @Type(() => ItemDetailsResponseDto)
  itemDetails: ItemDetailsResponseDto;
}
