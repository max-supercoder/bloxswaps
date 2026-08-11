import { type Category, Role } from "@bloxswaps/database";
import {
  CategoryResponseDto,
  CategoryTranslationResponseDto,
  CreateCategoryRequestDto,
  TranslateCategoryRequestDto,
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
  Query,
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
  listCategories() {
    return this.categoryService.listCategories();
  }

  @Post()
  @SerializeOptions({ type: CategoryResponseDto })
  createCategory(
    @Body(new ValidationPipe({ transform: true }))
    args: CreateCategoryRequestDto,
  ) {
    return this.categoryService.createCategory(args);
  }

  @Patch(":categoryId")
  @SerializeOptions({ type: CategoryResponseDto })
  updateCategory(
    @Param("categoryId") categoryId: Category["id"],
    @Body(new ValidationPipe({ transform: true }))
    args: UpdateCategoryRequestDto,
  ) {
    return this.categoryService.updateCategory(categoryId, args);
  }

  @Put(":categoryId/translations")
  @SerializeOptions({ type: CategoryTranslationResponseDto })
  upsertTranslation(
    @Param("categoryId") categoryId: Category["id"],
    @Body(new ValidationPipe({ transform: true }))
    args: UpsertCategoryTranslationRequestDto,
  ) {
    return this.categoryService.upsertTranslation(categoryId, args);
  }

  @Post(":categoryId/translations/translate")
  @SerializeOptions({ type: CategoryResponseDto })
  translateCategory(
    @Param("categoryId") categoryId: Category["id"],
    @Body(new ValidationPipe({ transform: true }))
    args: TranslateCategoryRequestDto,
  ) {
    return this.categoryService.translateCategory(categoryId, args);
  }

  @Delete(":categoryId")
  async deleteCategory(
    @Param("categoryId") categoryId: Category["id"],
    @Query("reassignTo") reassignTo?: Category["id"],
  ) {
    await this.categoryService.deleteCategory(categoryId, reassignTo);
  }
}
