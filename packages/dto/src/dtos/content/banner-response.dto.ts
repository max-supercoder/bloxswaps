import type { Banner } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import { BannerPostResponseDto } from "./banner-post-response.dto";

export class BannerResponseDto implements Partial<Banner> {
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

  /** The posts the banner runs in — the admin edits this list, so it ships with the banner. */
  @Expose()
  @Type(() => BannerPostResponseDto)
  posts: BannerPostResponseDto[];
}
