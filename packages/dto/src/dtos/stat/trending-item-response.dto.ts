import { Expose } from "class-transformer";
import { ItemDetailsResponseDto } from "../item/item-details-response.dto";

export class TrendingItemResponseDto extends ItemDetailsResponseDto {
  @Expose()
  volume: number;
}
