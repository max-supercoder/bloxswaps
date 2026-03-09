import type { AffiliateCode } from "@bloxswaps/database";
import {
  IsAlphanumeric,
  IsDefined,
  IsNotEmpty,
  IsString,
  MaxLength,
} from "class-validator";

export class AffiliateCodeRequestDto {
  @IsDefined()
  @IsString()
  @IsNotEmpty()
  @MaxLength(25, {
    message: "Affiliate code must be no longer than 25 characters",
  })
  @IsAlphanumeric("en-US", {
    message: "Affiliate code must contain only alphanumeric characters",
  })
  code: AffiliateCode["code"];
}
