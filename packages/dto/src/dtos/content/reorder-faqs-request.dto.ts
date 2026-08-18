import type { Faq } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import { ArrayNotEmpty, ArrayUnique, IsArray, IsString } from "class-validator";

export class ReorderFaqsRequestDto {
  /** FAQ ids in their new display order; index becomes Faq.order. */
  @Expose()
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsString({ each: true })
  faqIds: Faq["id"][];
}
