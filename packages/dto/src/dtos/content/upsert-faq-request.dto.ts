import { locales } from "@bloxswaps/common";
import type { FaqTranslation } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import { IsIn, IsNotEmpty, IsString, MaxLength } from "class-validator";

export class UpsertFaqRequestDto implements Partial<FaqTranslation> {
  @Expose()
  @IsNotEmpty()
  @IsIn([...locales])
  locale: FaqTranslation["locale"];

  @Expose()
  @IsNotEmpty()
  @IsString()
  @MaxLength(300)
  question: FaqTranslation["question"];

  @Expose()
  @IsNotEmpty()
  @IsString()
  @MaxLength(2000)
  answer: FaqTranslation["answer"];
}
