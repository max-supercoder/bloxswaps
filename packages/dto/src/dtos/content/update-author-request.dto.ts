import { SLUG_PATTERN } from "@bloxswaps/common";
import type { Author, Prisma } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import {
  IsArray,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  ValidateNested,
} from "class-validator";
import { AuthorSocialLinkDto } from "./author-social-link.dto";

// Not `implements Partial<Author>`: see CreateAuthorRequestDto — Json writes take Prisma's input
// type, which excludes null.
export class UpdateAuthorRequestDto {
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

  /** Tiptap document — the spec calls for a rich-text bio. */
  @Expose()
  @IsOptional()
  @IsObject()
  bio?: Prisma.InputJsonValue;

  @Expose()
  @IsOptional()
  @IsUrl()
  avatarUrl?: Author["avatarUrl"];

  @Expose()
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AuthorSocialLinkDto)
  socialLinks?: AuthorSocialLinkDto[];
}
