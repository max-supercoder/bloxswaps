import type { GiveawayItem } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import { IsInt, IsNotEmpty, IsPositive, IsString } from "class-validator";

export class GiveawayItemRequestDto implements Partial<GiveawayItem> {
  @Expose()
  @IsNotEmpty()
  @IsString()
  itemDetailsId: GiveawayItem["itemDetailsId"];

  @Expose()
  @IsNotEmpty()
  @IsInt()
  @IsPositive()
  quantity: GiveawayItem["quantity"];
}
