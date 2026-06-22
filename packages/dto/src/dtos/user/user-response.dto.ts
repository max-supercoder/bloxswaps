import type { Role, User } from "@bloxswaps/database";
import { Expose } from "class-transformer";

export class UserResponseDto implements Partial<User> {
  @Expose()
  id: User["id"];
  @Expose()
  robloxUsername: User["robloxUsername"];
  @Expose()
  robloxDisplayName: User["robloxDisplayName"];
  @Expose()
  robloxUserId: User["robloxUserId"];
  @Expose()
  avatarUrl: User["avatarUrl"];
  @Expose()
  roles: Role[];
}
