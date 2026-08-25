import type { User } from "@bloxswaps/database";
import { Expose } from "class-transformer";

export class TradePostUserResponseDto implements Partial<User> {
  @Expose()
  id: User["id"];

  @Expose()
  robloxDisplayName: User["robloxDisplayName"];

  @Expose()
  avatarUrl: User["avatarUrl"];
}
