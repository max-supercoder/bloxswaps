import { Role } from "@bloxswaps/database";
import {
  CreateItemGroupRequestDto,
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
  ValidationPipe,
} from "@nestjs/common";
import { Roles } from "../auth/role.decorator";
import { ItemService } from "../item/item.service";

@Controller("admin/item-groups")
@Roles(Role.ADMIN)
export class ItemGroupAdminController {
  constructor(private readonly itemService: ItemService) {}

  @Get()
  listGroups() {
    return this.itemService.getItemGroups();
  }

  @Post()
  createGroup(@Body(new ValidationPipe()) dto: CreateItemGroupRequestDto) {
    return this.itemService.createItemGroup(dto);
  }

  @Patch(":id")
  updateGroup(
    @Param("id") id: string,
    @Body(new ValidationPipe()) dto: UpdateItemGroupRequestDto,
  ) {
    return this.itemService.updateItemGroup(id, dto);
  }

  @Delete(":id")
  deleteGroup(@Param("id") id: string) {
    return this.itemService.deleteItemGroup(id);
  }
}
