import type { User } from "@bloxswaps/database";
import { IsDefined, IsNotEmpty, IsString } from "class-validator";

export class RobloxUsernameRequestDto implements Partial<User> {
  @IsDefined()
  @IsString()
  @IsNotEmpty()
  robloxUsername: User["robloxUsername"];
}
