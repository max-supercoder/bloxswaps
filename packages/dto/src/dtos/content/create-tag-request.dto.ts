import { SLUG_PATTERN } from "@bloxswaps/common";
import type { Tag } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from "class-validator";

export class CreateTagRequestDto implements Partial<Tag> {
  @Expose()
  @IsNotEmpty()
  @IsString()
  @MaxLength(60)
  name: Tag["name"];

  /**
   * Optional: the service derives it from the name, which is what the brief asks for. It is
   * accepted so an editor can pin a slug deliberately — a tag's slug is its public URL, and
   * "Murder Mystery 2" slugifying to `murder-mystery-2` is not always the wanted path.
   */
  @Expose()
  @IsOptional()
  @IsString()
  @Matches(SLUG_PATTERN)
  slug?: Tag["slug"];
}
