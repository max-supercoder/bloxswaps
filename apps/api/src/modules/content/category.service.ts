import { defaultLocale } from "@bloxswaps/common";
import { type Category, TranslationStatus } from "@bloxswaps/database";
import type {
  CreateCategoryRequestDto,
  TranslateCategoryRequestDto,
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
import { TranslationService } from "./translation.service";

@Injectable()
export class CategoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly revalidateService: ContentRevalidateService,
    private readonly translationService: TranslationService,
  ) {}

  async getCategoryBySlug(slug: Category["slug"]) {
    const category = await this.prisma.category.findUnique({
      where: { slug },
      include: { translations: true, _count: { select: { posts: true } } },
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
      include: { translations: true, _count: { select: { posts: true } } },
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

    // Saving from the admin means a person wrote this copy, which is what stops "Translate all"
    // from later replacing it with DeepL's version.
    const edited = {
      ...data,
      status: TranslationStatus.APPROVED,
      isMachineTranslated: false,
    };

    const translation = await this.prisma.categoryTranslation.upsert({
      where: { categoryId_locale: { categoryId, locale } },
      create: { categoryId, locale, ...edited },
      update: edited,
    });

    await this.revalidateService.revalidateAll();
    return translation;
  }

  async translateCategory(
    categoryId: Category["id"],
    args: TranslateCategoryRequestDto,
  ) {
    const category = await this.translationService.translateCategory(
      categoryId,
      args,
    );

    await this.revalidateService.revalidateAll();
    return category;
  }

  /**
   * Deletes a category, moving anything filed under it to `reassignToId` first. Post.categoryId
   * is not nullable, so a category holding posts can only go once they have somewhere to be —
   * the move and the delete share a transaction so a failure can never orphan them.
   */
  async deleteCategory(
    categoryId: Category["id"],
    reassignToId?: Category["id"],
  ) {
    const postCount = await this.prisma.post.count({ where: { categoryId } });

    if (postCount > 0 && !reassignToId)
      throw new BadRequestException(
        `Category ${categoryId} still has ${postCount} posts — choose a category to move them to`,
      );

    if (reassignToId) {
      if (reassignToId === categoryId)
        throw new BadRequestException(
          "Posts cannot be moved to the category being deleted",
        );

      const target = await this.prisma.category.count({
        where: { id: reassignToId },
      });
      if (!target)
        throw new NotFoundException(`Category ${reassignToId} not found`);

      await this.prisma.$transaction([
        this.prisma.post.updateMany({
          where: { categoryId },
          data: { categoryId: reassignToId },
        }),
        this.prisma.category.delete({ where: { id: categoryId } }),
      ]);
    } else {
      await this.prisma.category.delete({ where: { id: categoryId } });
    }

    await this.revalidateService.revalidateAll();
  }

  listCategories() {
    return this.prisma.category.findMany({
      orderBy: { slug: "asc" },
      include: { translations: true, _count: { select: { posts: true } } },
    });
  }

  async createCategory({ name, ...data }: CreateCategoryRequestDto) {
    const category = await this.prisma.category.create({
      data: {
        ...data,
        translations: { create: { locale: defaultLocale, name } },
      },
      include: { translations: true, _count: { select: { posts: true } } },
    });

    await this.revalidateService.revalidateAll();
    return category;
  }
}
