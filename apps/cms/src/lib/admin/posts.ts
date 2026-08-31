import { randomUUID } from "node:crypto";
import { defaultLocale } from "@bloxswaps/common";
import { DRAFT_SLUG_PREFIX, DRAFT_TITLE } from "@cms/constants/content";
import { EMPTY_DOC } from "@cms/constants/editor";
import type {
  Author,
  Category,
  Post,
  PostTranslation,
  Prisma,
  Tag,
} from "@cms/generated/client";
import { ContentStatus, TranslationStatus } from "@cms/generated/client";
import { BYLINE_INCLUDE } from "@cms/lib/content/posts";
import { revalidatePosts } from "@cms/lib/content/revalidate";
import { prisma } from "@cms/lib/db";

/// Unlike the public reads, the admin sees every status and every translation — drafts and
/// unreviewed machine output are exactly what an editor comes here to work on.
export interface PostListFilters {
  page: number;
  pageSize: number;
  search?: string;
  status?: Post["status"];
  authorId?: Author["id"];
  categoryId?: Post["categoryId"];
  locale?: PostTranslation["locale"];
}

export async function listPosts({
  page,
  pageSize,
  search,
  status,
  authorId,
  categoryId,
  locale,
}: PostListFilters) {
  const translationFilter: Prisma.PostTranslationWhereInput = {
    ...(locale ? { locale } : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: search, mode: "insensitive" } },
            { slug: { contains: search } },
          ],
        }
      : {}),
  };

  const where: Prisma.PostWhereInput = {
    ...(status ? { status } : {}),
    ...(categoryId ? { categoryId } : {}),
    ...(authorId ? { authors: { some: { authorId } } } : {}),
    ...(locale || search ? { translations: { some: translationFilter } } : {}),
  };

  const [items, total] = await prisma.$transaction([
    prisma.post.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        authors: BYLINE_INCLUDE,
        category: true,
        // No bodies: the list renders titles and coverage counts, and a Tiptap document per
        // translation would be megabytes the page throws away.
        translations: {
          select: {
            locale: true,
            slug: true,
            title: true,
            status: true,
            isMachineTranslated: true,
            updatedAt: true,
          },
        },
      },
    }),
    prisma.post.count({ where }),
  ]);

  return {
    items: items.map((post) => ({
      ...post,
      authors: post.authors.map(({ author }) => author),
    })),
    meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) },
  };
}

/**
 * What the library holds, regardless of the filters in the URL. The header states the whole
 * collection, so filtering must not make the totals move — that is what the result count is for.
 */
export async function summarisePosts() {
  const [byStatus, needsReview, overdue] = await Promise.all([
    prisma.post.groupBy({ by: ["status"], _count: { status: true } }),
    prisma.post.count({
      where: {
        translations: {
          some: { status: TranslationStatus.MACHINE_TRANSLATED },
        },
      },
    }),
    // The same condition as `isOverdue`, asked of the whole table rather than one row.
    prisma.post.count({
      where: {
        status: ContentStatus.SCHEDULED,
        scheduledFor: { lte: new Date() },
      },
    }),
  ]);

  const counts = Object.fromEntries(
    byStatus.map((row) => [row.status, row._count.status]),
  ) as Partial<Record<Post["status"], number>>;

  return {
    total: byStatus.reduce((sum, row) => sum + row._count.status, 0),
    drafts: counts[ContentStatus.DRAFT] ?? 0,
    inReview: counts[ContentStatus.IN_REVIEW] ?? 0,
    scheduled: counts[ContentStatus.SCHEDULED] ?? 0,
    /// Scheduled, and the date has been and gone — see isOverdue.
    overdue,
    published: counts[ContentStatus.PUBLISHED] ?? 0,
    needsReview,
  };
}

export const listAuthorOptions = () =>
  prisma.author.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

/// Only locales that actually have a translation — the filter should not offer 21 options when
/// the library only holds copy in a handful.
export const listLocaleOptions = async () => {
  const rows = await prisma.postTranslation.findMany({
    distinct: ["locale"],
    select: { locale: true },
    orderBy: { locale: "asc" },
  });

  return rows.map((row) => row.locale);
};

export const listCategoryOptions = () =>
  prisma.category.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

export type AdminPostListItem = Awaited<
  ReturnType<typeof listPosts>
>["items"][number];
export type AdminPostStatus = ContentStatus;
export type AdminCategoryOption = Pick<Category, "id" | "name">;
export type AdminAuthorOption = Pick<Author, "id" | "name">;

/**
 * An empty draft, created without asking for anything. Every field a post needs is editable in
 * the editor, so a form in front of it only delays the writing — the guards that matter run at
 * publish, where they can still be enforced.
 *
 * The category is the one field the schema requires, so the draft borrows the first one and the
 * editor changes it. The slug carries a random suffix because two untitled drafts must be able to
 * exist at once, and `[locale, slug]` is unique.
 */
export async function createDraft() {
  const category = await prisma.category.findFirst({
    orderBy: { name: "asc" },
  });
  if (!category)
    throw new Error("Create a category before writing the first post");

  return prisma.post.create({
    data: {
      categoryId: category.id,
      translations: {
        create: {
          locale: defaultLocale,
          slug: `${DRAFT_SLUG_PREFIX}${randomUUID().slice(0, 8)}`,
          title: DRAFT_TITLE,
          body: EMPTY_DOC,
          status: TranslationStatus.APPROVED,
        },
      },
    },
  });
}

export interface UpdatePostInput {
  tagIds?: Tag["id"][];
  categoryId?: Post["categoryId"];
  authorIds?: Author["id"][];
  isFeatured?: Post["isFeatured"];
  featuredImageUrl?: Post["featuredImageUrl"];
  featuredImageAlt?: Post["featuredImageAlt"];
}

/// Post-level fields — everything that is the same in every language.
export async function updatePost(
  postId: Post["id"],
  { authorIds, tagIds, ...data }: UpdatePostInput,
) {
  const post = await prisma.post.update({
    where: { id: postId },
    data: {
      ...data,
      // `set`, not `connect`: the caller sends the post's whole tag list, so a tag the editor
      // removed has to be detached as well.
      ...(tagIds ? { tags: { set: tagIds.map((id) => ({ id })) } } : {}),
      // The join rows carry `position`, so the byline is replaced wholesale rather than `set` —
      // that also renumbers, which is how a reorder is saved.
      ...(authorIds
        ? {
            authors: {
              deleteMany: {},
              create: authorIds.map((authorId, position) => ({
                authorId,
                position,
              })),
            },
          }
        : {}),
    },
    include: { translations: true },
  });

  // isFeatured moves a post in and out of the index carousel, and the byline and cover image are
  // rendered on every card, so a live post's pages have to be refreshed.
  if (post.status === ContentStatus.PUBLISHED)
    await revalidatePosts(
      post.translations
        .filter(
          (translation) => translation.status === TranslationStatus.APPROVED,
        )
        .map((translation) => ({
          locale: translation.locale,
          slug: translation.slug,
        })),
    );

  return post;
}

/// Takes every locale and the revision history with it, so callers confirm first.
export async function deletePost(postId: Post["id"]) {
  const deleted = await prisma.post.delete({
    where: { id: postId },
    include: { translations: true },
  });

  // A live post's URLs must stop being served from cache — they are 404s now.
  if (deleted.status === ContentStatus.PUBLISHED)
    await revalidatePosts(
      deleted.translations
        .filter(
          (translation) => translation.status === TranslationStatus.APPROVED,
        )
        .map((translation) => ({
          locale: translation.locale,
          slug: translation.slug,
        })),
    );

  return deleted;
}

export async function deleteTranslation(
  postId: Post["id"],
  locale: PostTranslation["locale"],
) {
  if (locale === defaultLocale)
    throw new Error(
      `The ${defaultLocale} source translation cannot be deleted`,
    );

  const deleted = await prisma.postTranslation.delete({
    where: { postId_locale: { postId, locale } },
  });

  await revalidatePosts([{ locale, slug: deleted.slug }]);

  return deleted;
}

export const listTagOptions = () =>
  prisma.tag.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

export type AdminTagOption = Pick<Tag, "id" | "name">;

/// Scheduled, and its moment has been and gone — the schedule tried and something refused it. A
/// derived state rather than a stored one: nothing writes it, so nothing can leave it stale.
export const isOverdue = (post: Pick<Post, "status" | "scheduledFor">) =>
  post.status === ContentStatus.SCHEDULED &&
  post.scheduledFor !== null &&
  post.scheduledFor <= new Date();

/// The feed names a post by its source title, which is what the Blog list shows too.
export const sourceTitle = (post: { translations: PostTranslation[] }) =>
  post.translations.find((translation) => translation.locale === defaultLocale)
    ?.title ??
  post.translations[0]?.title ??
  "Untitled";
