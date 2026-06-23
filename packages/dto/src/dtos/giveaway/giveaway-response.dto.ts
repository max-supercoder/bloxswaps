import type { Giveaway } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import { GiveawayItemResponseDto } from "./giveaway-item-response.dto";
import { GiveawayTaskResponseDto } from "./giveaway-task-response.dto";
import { GiveawayWinnerResponseDto } from "./giveaway-winner-response.dto";

export class GiveawayResponseDto implements Partial<Giveaway> {
  @Expose()
  id: Giveaway["id"];

  @Expose()
  startsAt: Giveaway["startsAt"];

  @Expose()
  endsAt: Giveaway["endsAt"];

  @Expose()
  winnerCount: Giveaway["winnerCount"];

  @Expose()
  languageCode: Giveaway["languageCode"];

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
