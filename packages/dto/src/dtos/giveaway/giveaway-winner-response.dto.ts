import type { GiveawayWinner } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import { GiveawayWinnerUserResponseDto } from "./giveaway-winner-user-response.dto";

export class GiveawayWinnerResponseDto implements Partial<GiveawayWinner> {
  @Expose()
  createdAt: GiveawayWinner["createdAt"];

  @Expose()
  @Type(() => GiveawayWinnerUserResponseDto)
  user: GiveawayWinnerUserResponseDto;
}
