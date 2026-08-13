import { SLUG_PATTERN } from "@bloxswaps/common";
import type { Tag } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import { IsOptional, IsString, Matches, MaxLength } from "class-validator";

export class UpdateTagRequestDto implements Partial<Tag> {
  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  name?: Tag["name"];

  /**
   * Renaming a tag leaves its slug alone unless one is sent explicitly — the slug is an indexed
   * URL, and quietly moving it on a rename would drop the tag page's rankings and backlinks.
   */
  @Expose()
  @IsOptional()
  @IsString()
  @Matches(SLUG_PATTERN)
  slug?: Tag["slug"];
}
