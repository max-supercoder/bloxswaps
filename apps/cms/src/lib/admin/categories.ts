import { defaultLocale } from "@bloxswaps/common";
import type { Category, CategoryTranslation } from "@cms/generated/client";
import { TranslationStatus } from "@cms/generated/client";
import { revalidateAll } from "@cms/lib/content/revalidate";
import { prisma } from "@cms/lib/db";

/**
 * Every category with its copy in one locale, plus how many posts sit in it.
 *
 * The count is what makes deletion safe to offer: `Post.categoryId` is not nullable, so a category
 * holding posts cannot simply be removed, and the screen has to know that before it asks.
 */
export async function listCategories(locale: CategoryTranslation["locale"]) {
  return prisma.category.findMany({
    orderBy: { name: "asc" },
    include: {
      translations: { where: { locale } },
      _count: { select: { posts: true } },
    },
  });
}

export type AdminCategory = Awaited<ReturnType<typeof listCategories>>[number];

/**
 * Prisma reports a taken slug as P2002 naming the invocation and the column. That text reaches the
 * editor verbatim in development and is replaced by a generic string in production, so neither
 * case tells them the one thing they can act on: pick another slug.
 */
const asSlugConflict = (error: unknown, slug: Category["slug"]) => {
  if ((error as { code?: string }).code === "P2002")
    return new Error(`The slug "${slug}" is already taken by another category`);

  return error;
};

export interface CategoryInput {
  slug: Category["slug"];
  name: Category["name"];
  featuredImageUrl: Category["featuredImageUrl"];
  iconUrl: Category["iconUrl"];
}

/**
 * The locale-agnostic half: slug, the fallback display name, and the two images.
 *
 * A slug change is deliberately NOT given a redirect, unlike a post's. `/blog/category/<slug>` is a
 * live URL, so this leaves the old one 404ing — see the note in the screen. Adding one means
 * deciding what a category redirect should do to its paginated pages, which is a product question.
 */
export async function updateCategory(
  categoryId: Category["id"],
  input: CategoryInput,
) {
  const category = await prisma.category
    .update({
      where: { id: categoryId },
      data: input,
      include: { translations: { where: { locale: defaultLocale } } },
    })
    .catch((error: unknown) => {
      throw asSlugConflict(error, input.slug);
    });

  // A category's name and slug ride along on every post card that references it, so there is no
  // narrower purge than everything.
  await revalidateAll();

  return category;
}

export interface CategoryTranslationInput {
  name: CategoryTranslation["name"];
  pageDescription: CategoryTranslation["pageDescription"];
  metaTitle: CategoryTranslation["metaTitle"];
  metaDescription: CategoryTranslation["metaDescription"];
}

/// Nothing machine-translates categories, so the admin is the only writer of their 21 locales and
/// a save is always human-approved.
export async function saveCategoryTranslation(
  categoryId: Category["id"],
  locale: CategoryTranslation["locale"],
  input: CategoryTranslationInput,
) {
  const data = {
    ...input,
    status: TranslationStatus.APPROVED,
    isMachineTranslated: false,
  };

  await prisma.categoryTranslation.upsert({
    where: { categoryId_locale: { categoryId, locale } },
    create: { categoryId, locale, ...data },
    update: data,
  });

  await revalidateAll();
}

export interface CreateCategoryInput {
  slug: Category["slug"];
  name: Category["name"];
  /// The English copy, written at the same time — a category with no translation renders nowhere.
  translationName: CategoryTranslation["name"];
  locale: CategoryTranslation["locale"];
}

export async function createCategory({
  locale,
  name,
  slug,
  translationName,
}: CreateCategoryInput) {
  const category = await prisma.category
    .create({
      data: {
        slug,
        name,
        translations: {
          create: {
            locale,
            name: translationName,
            status: TranslationStatus.APPROVED,
          },
        },
      },
    })
    .catch((error: unknown) => {
      throw asSlugConflict(error, slug);
    });

  await revalidateAll();

  return category;
}

/**
 * Removing a category takes its translations with it and starts 404ing its page.
 *
 * `reassignTo` is required whenever posts still point at it: the foreign key is not nullable, so
 * the posts move first or the delete fails. Both happen in one transaction, because a move that
 * succeeded followed by a delete that did not would leave posts in the wrong category silently.
 */
export async function deleteCategory(
  categoryId: Category["id"],
  reassignTo?: Category["id"],
) {
  const posts = await prisma.post.count({ where: { categoryId } });

  if (posts > 0 && !reassignTo)
    throw new Error(
      `This category holds ${posts} post${posts === 1 ? "" : "s"}, so a category to move them to is required`,
    );
  if (reassignTo === categoryId)
    throw new Error("Posts cannot be moved to the category being deleted");

  // The delete returns the row it removed, which is the only chance to read a name that is about
  // to stop existing.
  const deleted = await prisma.$transaction(async (tx) => {
    if (posts > 0 && reassignTo)
      await tx.post.updateMany({
        where: { categoryId },
        data: { categoryId: reassignTo },
      });

    return tx.category.delete({
      where: { id: categoryId },
      include: { translations: { where: { locale: defaultLocale } } },
    });
  });

  await revalidateAll();

  return deleted;
}
