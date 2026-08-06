import { SLUG_PATTERN } from "@bloxswaps/common";
import type { Author } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import {
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
} from "class-validator";

export class UpdateAuthorRequestDto implements Partial<Author> {
  @Expose()
  @IsOptional()
  @IsString()
  @Matches(SLUG_PATTERN)
  slug?: Author["slug"];

  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: Author["name"];

  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  title?: Author["title"];

  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  bio?: Author["bio"];

  @Expose()
  @IsOptional()
  @IsUrl()
  avatarUrl?: Author["avatarUrl"];
}
