import type { GiveawayItem } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import { ItemDetailsResponseDto } from "../item/item-details-response.dto";

export class GiveawayItemResponseDto
  implements Pick<GiveawayItem, "itemDetailsId" | "quantity">
{
  @Expose()
  itemDetailsId: GiveawayItem["itemDetailsId"];

  @Expose()
  quantity: GiveawayItem["quantity"];

  @Expose()
  @Type(() => ItemDetailsResponseDto)
  itemDetails: ItemDetailsResponseDto;
}
