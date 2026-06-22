import type { Giveaway } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import { CreateGiveawayRequestDto } from "./create-giveaway-request.dto";
import { GiveawayItemResponseDto } from "./giveaway-item-response.dto";
import { GiveawayTaskResponseDto } from "./giveaway-task-response.dto";
import { GiveawayWinnerResponseDto } from "./giveaway-winner-response.dto";

export class GiveawayResponseDto extends CreateGiveawayRequestDto {
  @Expose()
  id: Giveaway["id"];

  @Expose()
  @Type(() => GiveawayItemResponseDto)
  items: GiveawayItemResponseDto[];

  @Expose()
  @Type(() => GiveawayTaskResponseDto)
  tasks: GiveawayTaskResponseDto[];

  @Expose()
  @Type(() => GiveawayWinnerResponseDto)
  winners?: GiveawayWinnerResponseDto[];
}
