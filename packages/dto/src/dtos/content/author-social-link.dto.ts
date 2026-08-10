import { Expose } from "class-transformer";
import { IsNotEmpty, IsString, IsUrl, MaxLength } from "class-validator";

/**
 * One row of an author's social links. The label names the network, so adding a platform is
 * content rather than a code change — the public page falls back to deriving it from the
 * hostname when a label is empty, which is how every link migrated from the old string list.
 */
export class AuthorSocialLinkDto {
  @Expose()
  @IsString()
  @MaxLength(40)
  label: string;

  @Expose()
  @IsNotEmpty()
  @IsUrl()
  url: string;
}
