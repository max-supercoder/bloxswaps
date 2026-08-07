import type { Category } from "@bloxswaps/database";
import type {
  CreateCategoryRequestDto,
  UpdateCategoryRequestDto,
  UpsertCategoryTranslationRequestDto,
} from "@bloxswaps/dto";
import { PrismaService } from "@bloxswaps/nest";
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ContentRevalidateService } from "./content-revalidate.service";

@Injectable()
export class CategoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly revalidateService: ContentRevalidateService,
  ) {}

  async getCategoryBySlug(slug: Category["slug"]) {
    const category = await this.prisma.category.findUnique({
      where: { slug },
      include: { translations: true },
    });
    if (!category) throw new NotFoundException(`Category ${slug} not found`);
    return category;
  }

  // A category's name, hero image and icon render on the blog index, its own page and every post
  // card, so any edit invalidates more pages than it is worth enumerating.
  async updateCategory(
    categoryId: Category["id"],
    data: UpdateCategoryRequestDto,
  ) {
    const category = await this.prisma.category.update({
      where: { id: categoryId },
      data,
      include: { translations: true },
    });

    await this.revalidateService.revalidateAll();
    return category;
  }

  async upsertTranslation(
    categoryId: Category["id"],
    { locale, ...data }: UpsertCategoryTranslationRequestDto,
  ) {
    const exists = await this.prisma.category.count({
      where: { id: categoryId },
    });
    if (!exists)
      throw new NotFoundException(`Category ${categoryId} not found`);

    const translation = await this.prisma.categoryTranslation.upsert({
      where: { categoryId_locale: { categoryId, locale } },
      create: { categoryId, locale, ...data },
      update: data,
    });

    await this.revalidateService.revalidateAll();
    return translation;
  }

  async deleteCategory(categoryId: Category["id"]) {
    const postCount = await this.prisma.post.count({ where: { categoryId } });
    if (postCount > 0)
      throw new BadRequestException(
        `Category ${categoryId} still has ${postCount} posts — reassign them first`,
      );

    return this.prisma.category.delete({ where: { id: categoryId } });
  }

  listCategories() {
    return this.prisma.category.findMany({
      orderBy: { slug: "asc" },
      include: { translations: true },
    });
  }

  createCategory(data: CreateCategoryRequestDto) {
    return this.prisma.category.create({
      data,
      include: { translations: true },
    });
  }
}
