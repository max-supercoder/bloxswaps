import { Expose } from "class-transformer";
import { ItemDetailsBaseResponseDto } from "../item/item-details-base-response.dto";

export class TrendingItemResponseDto extends ItemDetailsBaseResponseDto {
  @Expose()
  volume: number;
}
