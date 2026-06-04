import type { GiveawayWinner } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";

class GiveawayWinnerUserResponseDto {
  @Expose()
  robloxUsername: string;

  @Expose()
  robloxDisplayName: string;

  @Expose()
  robloxUserId: string;
}

export class GiveawayWinnerResponseDto implements Partial<GiveawayWinner> {
  @Expose()
  createdAt: Date;

  @Expose()
  @Type(() => GiveawayWinnerUserResponseDto)
  user: GiveawayWinnerUserResponseDto;
}
