import type { User } from "@bloxswaps/database";
import {
  IsDefined,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
} from "class-validator";

// How the user proves they own the account: a passphrase in their bio, or friend requests to our bots.
export const LOGIN_METHOD = {
  Passphrase: "passphrase",
  FriendRequest: "friendRequest",
} as const;
export type LoginMethod = (typeof LOGIN_METHOD)[keyof typeof LOGIN_METHOD];

export class LoginRequestDto implements Partial<User> {
  @IsDefined()
  @IsString()
  @IsNotEmpty()
  robloxUsername: User["robloxUsername"];

  @IsOptional()
  @IsIn(Object.values(LOGIN_METHOD))
  loginMethod?: LoginMethod;
}
