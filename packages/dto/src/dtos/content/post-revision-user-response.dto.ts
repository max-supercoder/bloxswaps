import type { User } from "@bloxswaps/database";
import { Expose } from "class-transformer";

/** Who made a revision — display identity only, no account details. */
export class PostRevisionUserResponseDto implements Partial<User> {
  @Expose()
  id: User["id"];

  @Expose()
  robloxUsername: User["robloxUsername"];

  @Expose()
  robloxDisplayName: User["robloxDisplayName"];

  @Expose()
  avatarUrl: User["avatarUrl"];
}
