import { Role, type Tag } from "@bloxswaps/database";
import {
  CreateTagRequestDto,
  TagResponseDto,
  UpdateTagRequestDto,
} from "@bloxswaps/dto";
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  SerializeOptions,
  ValidationPipe,
} from "@nestjs/common";
import { Roles } from "../auth/role.decorator";
import { TagService } from "../content/tag.service";

@Controller("admin/tags")
@Roles(Role.ADMIN, Role.EDITOR)
export class TagAdminController {
  constructor(private readonly tagService: TagService) {}

  @Get()
  @SerializeOptions({ type: TagResponseDto })
  listTags() {
    return this.tagService.listTags();
  }

  @Post()
  @SerializeOptions({ type: TagResponseDto })
  createTag(
    @Body(new ValidationPipe({ transform: true })) args: CreateTagRequestDto,
  ) {
    return this.tagService.createTag(args);
  }

  @Patch(":tagId")
  @SerializeOptions({ type: TagResponseDto })
  updateTag(
    @Param("tagId") tagId: Tag["id"],
    @Body(new ValidationPipe({ transform: true })) args: UpdateTagRequestDto,
  ) {
    return this.tagService.updateTag(tagId, args);
  }

  @Delete(":tagId")
  async deleteTag(@Param("tagId") tagId: Tag["id"]) {
    await this.tagService.deleteTag(tagId);
  }
}
