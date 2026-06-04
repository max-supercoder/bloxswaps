import { Expose, Type } from "class-transformer";
import { ItemDetailsResponseDto } from "../item/item-details-response.dto";
import { GiveawayItemsRequestResponseDto } from "./giveaway-items-request-response.dto";

export class GiveawayItemResponseDto extends GiveawayItemsRequestResponseDto {
  @Expose()
  @Type(() => ItemDetailsResponseDto)
  itemDetails: ItemDetailsResponseDto;
}
