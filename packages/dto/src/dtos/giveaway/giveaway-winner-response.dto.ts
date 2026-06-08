import type { GiveawayWinner, User } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";

class GiveawayWinnerUserResponseDto implements Partial<User> {
  @Expose()
  robloxUsername: User["robloxUsername"];

  @Expose()
  robloxDisplayName: User["robloxDisplayName"];

  @Expose()
  robloxUserId: User["robloxUserId"];
}

export class GiveawayWinnerResponseDto implements Partial<GiveawayWinner> {
  @Expose()
  createdAt: GiveawayWinner["createdAt"];

  @Expose()
  @Type(() => GiveawayWinnerUserResponseDto)
  user: GiveawayWinnerUserResponseDto;
}
