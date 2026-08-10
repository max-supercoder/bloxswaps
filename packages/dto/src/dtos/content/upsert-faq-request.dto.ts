import { locales } from "@bloxswaps/common";
import type { FaqTranslation, Prisma } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import {
  IsIn,
  IsNotEmpty,
  IsObject,
  IsString,
  MaxLength,
} from "class-validator";

// Not `implements Partial<FaqTranslation>`: `answer` is a write, and Prisma's input type for a
// Json column excludes null, unlike the read type the response DTO uses.
export class UpsertFaqRequestDto {
  @Expose()
  @IsNotEmpty()
  @IsIn([...locales])
  locale: FaqTranslation["locale"];

  @Expose()
  @IsNotEmpty()
  @IsString()
  @MaxLength(300)
  question: FaqTranslation["question"];

  /** Tiptap document — shape is validated by the editor, not here. */
  @Expose()
  @IsNotEmpty()
  @IsObject()
  answer: Prisma.InputJsonValue;
}
