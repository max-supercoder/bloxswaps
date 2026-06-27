import type { User } from "@bloxswaps/database";
import { Expose } from "class-transformer";

export class GiveawayWinnerUserResponseDto
  implements
    Pick<
      User,
      "robloxUsername" | "robloxDisplayName" | "robloxUserId" | "avatarUrl"
    >
{
  @Expose()
  robloxUsername: User["robloxUsername"];

  @Expose()
  robloxDisplayName: User["robloxDisplayName"];

  @Expose()
  robloxUserId: User["robloxUserId"];

  @Expose()
  avatarUrl: User["avatarUrl"];
}
