import type { GiveawayItem } from "@bloxswaps/database";
import { IsInt, IsNotEmpty, IsPositive, IsString } from "class-validator";

export class GiveawayItemsRequestDto implements Partial<GiveawayItem> {
  @IsNotEmpty()
  @IsString()
  itemDetailsId: string;

  @IsNotEmpty()
  @IsInt()
  @IsPositive()
  quantity: number;
}
