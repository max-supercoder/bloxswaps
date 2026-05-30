import { Role } from "@bloxswaps/database";
import {
  CreateItemGroupRequestDto,
  ItemGroupMetadataResponseDto,
  ItemGroupResponseDto,
  UpdateItemGroupRequestDto,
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
import { ItemService } from "../item/item.service";

@Controller("admin/item-groups")
@Roles(Role.ADMIN)
export class ItemGroupAdminController {
  constructor(private readonly itemService: ItemService) {}

  @Get()
  @SerializeOptions({ type: ItemGroupResponseDto })
  getItemGroups() {
    return this.itemService.getItemGroups();
  }

  @Post()
  @SerializeOptions({ type: ItemGroupResponseDto })
  createItemGroup(@Body(new ValidationPipe()) dto: CreateItemGroupRequestDto) {
    return this.itemService.createItemGroup(dto);
  }

  @Patch(":id")
  @SerializeOptions({ type: ItemGroupResponseDto })
  updateItemGroup(
    @Param("id") id: string,
    @Body(new ValidationPipe()) dto: UpdateItemGroupRequestDto,
  ) {
    return this.itemService.updateItemGroup(id, dto);
  }

  @Delete(":id")
  @SerializeOptions({ type: ItemGroupMetadataResponseDto })
  deleteItemGroup(@Param("id") id: string) {
    return this.itemService.deleteItemGroup(id);
  }
}
