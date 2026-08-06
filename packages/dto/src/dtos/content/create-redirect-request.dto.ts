import { PAGE_PATH_PATTERN } from "@bloxswaps/common";
import type { Redirect } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from "class-validator";

export class CreateRedirectRequestDto implements Partial<Redirect> {
  @Expose()
  @IsNotEmpty()
  @IsString()
  @MaxLength(300)
  @Matches(PAGE_PATH_PATTERN)
  fromPath: Redirect["fromPath"];

  @Expose()
  @IsNotEmpty()
  @IsString()
  @MaxLength(300)
  @Matches(PAGE_PATH_PATTERN)
  toPath: Redirect["toPath"];

  @Expose()
  @IsOptional()
  @IsIn([301, 302])
  statusCode?: Redirect["statusCode"];
}
