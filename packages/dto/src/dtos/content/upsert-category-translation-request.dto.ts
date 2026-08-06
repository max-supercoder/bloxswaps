import { locales } from "@bloxswaps/common";
import type { CategoryTranslation } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from "class-validator";
import {
  META_DESCRIPTION_MAX_LENGTH,
  META_TITLE_MAX_LENGTH,
} from "./constants";

export class UpsertCategoryTranslationRequestDto
  implements Partial<CategoryTranslation>
{
  @Expose()
  @IsNotEmpty()
  @IsIn([...locales])
  locale: CategoryTranslation["locale"];

  @Expose()
  @IsNotEmpty()
  @IsString()
  @MaxLength(120)
  name: CategoryTranslation["name"];

  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  pageDescription: CategoryTranslation["pageDescription"];

  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(META_TITLE_MAX_LENGTH)
  metaTitle: CategoryTranslation["metaTitle"];

  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(META_DESCRIPTION_MAX_LENGTH)
  metaDescription: CategoryTranslation["metaDescription"];
}
