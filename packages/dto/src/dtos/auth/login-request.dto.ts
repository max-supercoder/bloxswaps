import { LoginMethod } from "@bloxswaps/common";
import type { User } from "@bloxswaps/database";
import {
  IsDefined,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
} from "class-validator";

export class LoginRequestDto implements Partial<User> {
  @IsDefined()
  @IsString()
  @IsNotEmpty()
  robloxUsername: User["robloxUsername"];

  @IsOptional()
  @IsEnum(LoginMethod)
  loginMethod?: LoginMethod;
}
