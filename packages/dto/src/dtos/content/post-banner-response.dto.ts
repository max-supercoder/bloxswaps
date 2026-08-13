import type { Banner } from "@bloxswaps/database";
import { Expose } from "class-transformer";

/**
 * Banner subset projected onto a post. Deliberately not `BannerResponseDto`: that one carries the
 * full list of posts the banner runs in, which is editorial data a reader has no use for.
 */
export class PostBannerResponseDto implements Partial<Banner> {
  @Expose()
  id: Banner["id"];

  @Expose()
  anchorText: Banner["anchorText"];

  @Expose()
  linkUrl: Banner["linkUrl"];

  @Expose()
  imageUrl: Banner["imageUrl"];

  @Expose()
  heading: Banner["heading"];

  @Expose()
  body: Banner["body"];
}
