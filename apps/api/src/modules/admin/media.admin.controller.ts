import { MEDIA_MAX_UPLOAD_BYTES } from "@bloxswaps/common";
import { Role } from "@bloxswaps/database";
import { MediaUploadResponseDto } from "@bloxswaps/dto";
import {
  Controller,
  Post,
  SerializeOptions,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { Roles } from "../auth/role.decorator";
import { MediaService } from "../content/media.service";

@Controller("admin/media")
@Roles(Role.ADMIN, Role.EDITOR)
export class MediaAdminController {
  constructor(private readonly mediaService: MediaService) {}

  @Post("images")
  @SerializeOptions({ type: MediaUploadResponseDto })
  // Memory storage: the file is forwarded to S3 in this request and never touches the container's
  // disk, which ECS tasks treat as ephemeral anyway.
  @UseInterceptors(
    FileInterceptor("file", { limits: { fileSize: MEDIA_MAX_UPLOAD_BYTES } }),
  )
  uploadImage(@UploadedFile() file: Express.Multer.File) {
    return this.mediaService.uploadImage(file);
  }
}
