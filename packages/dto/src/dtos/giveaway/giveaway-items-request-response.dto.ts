import type { GiveawayItem } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import { IsInt, IsNotEmpty, IsPositive, IsString } from "class-validator";

export class GiveawayItemsRequestResponseDto implements Partial<GiveawayItem> {
  @Expose()
  @IsNotEmpty()
  @IsString()
  itemDetailsId: string;

  @Expose()
  @IsNotEmpty()
  @IsInt()
  @IsPositive()
  quantity: number;
}
