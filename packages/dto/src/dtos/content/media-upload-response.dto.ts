import { Expose } from "class-transformer";

export class MediaUploadResponseDto {
  /** Public CDN URL of the stored object, ready to drop straight into a Tiptap image node. */
  @Expose()
  url: string;
}
