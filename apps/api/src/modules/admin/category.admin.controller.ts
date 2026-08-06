import { type Category, Role } from "@bloxswaps/database";
import {
  CategoryResponseDto,
  CategoryTranslationResponseDto,
  CreateCategoryRequestDto,
  UpdateCategoryRequestDto,
  UpsertCategoryTranslationRequestDto,
} from "@bloxswaps/dto";
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  SerializeOptions,
  ValidationPipe,
} from "@nestjs/common";
import { Roles } from "../auth/role.decorator";
import { CategoryService } from "../content/category.service";

@Controller("admin/categories")
@Roles(Role.ADMIN, Role.EDITOR)
export class CategoryAdminController {
  constructor(private readonly categoryService: CategoryService) {}

  @Get()
  @SerializeOptions({ type: CategoryResponseDto })
  async listCategories() {
    return await this.categoryService.listCategories();
  }

  @Post()
  @SerializeOptions({ type: CategoryResponseDto })
  async createCategory(
    @Body(new ValidationPipe({ transform: true }))
    args: CreateCategoryRequestDto,
  ) {
    return await this.categoryService.createCategory(args);
  }

  @Patch(":categoryId")
  @SerializeOptions({ type: CategoryResponseDto })
  async updateCategory(
    @Param("categoryId") categoryId: Category["id"],
    @Body(new ValidationPipe({ transform: true }))
    args: UpdateCategoryRequestDto,
  ) {
    return await this.categoryService.updateCategory(categoryId, args);
  }

  @Put(":categoryId/translations")
  @SerializeOptions({ type: CategoryTranslationResponseDto })
  async upsertTranslation(
    @Param("categoryId") categoryId: Category["id"],
    @Body(new ValidationPipe({ transform: true }))
    args: UpsertCategoryTranslationRequestDto,
  ) {
    return await this.categoryService.upsertTranslation(categoryId, args);
  }

  @Delete(":categoryId")
  async deleteCategory(@Param("categoryId") categoryId: Category["id"]) {
    await this.categoryService.deleteCategory(categoryId);
  }
}
