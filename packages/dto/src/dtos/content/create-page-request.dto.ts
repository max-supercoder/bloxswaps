import { PAGE_PATH_PATTERN } from "@bloxswaps/common";
import type { Page } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import { IsNotEmpty, IsString, Matches, MaxLength } from "class-validator";

export class CreatePageRequestDto implements Partial<Page> {
  @Expose()
  @IsNotEmpty()
  @IsString()
  @MaxLength(300)
  @Matches(PAGE_PATH_PATTERN)
  path: Page["path"];
}
