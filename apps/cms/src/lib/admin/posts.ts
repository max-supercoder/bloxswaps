import type {
  Author,
  Category,
  Post,
  PostTranslation,
  Prisma,
} from "../../../generated/client";
import { ContentStatus, TranslationStatus } from "../../../generated/client";
import { BYLINE_INCLUDE } from "../content/posts";
import { revalidatePosts } from "../content/revalidate";
import { prisma } from "../db";

/// A post starts in English and is translated outward from there.
const SOURCE_LOCALE = "en";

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
    orderBy: { game: "asc" },
    select: { id: true, game: true },
  });

export type AdminPostListItem = Awaited<
  ReturnType<typeof listPosts>
>["items"][number];
export type AdminPostStatus = ContentStatus;
export type AdminCategoryOption = Pick<Category, "id" | "game">;
export type AdminAuthorOption = Pick<Author, "id" | "name">;

export interface CreatePostInput {
  categoryId: Post["categoryId"];
  authorIds: Author["id"][];
  isFeatured?: Post["isFeatured"];
  featuredImageUrl?: Post["featuredImageUrl"];
  featuredImageAlt?: Post["featuredImageAlt"];
  /// The English source. A post starts life in one locale and is translated from it.
  translation: {
    slug: PostTranslation["slug"];
    title: PostTranslation["title"];
    body: Prisma.InputJsonValue;
  };
}

export async function createPost({
  authorIds,
  translation,
  ...data
}: CreatePostInput) {
  const post = await prisma.post.create({
    data: {
      ...data,
      // The order sent is the byline order — the first id is the lead author.
      authors: {
        create: authorIds.map((authorId, position) => ({
          authorId,
          position,
        })),
      },
      translations: {
        create: {
          ...translation,
          locale: SOURCE_LOCALE,
          status: TranslationStatus.APPROVED,
        },
      },
    },
  });

  return post;
}

export interface UpdatePostInput {
  categoryId?: Post["categoryId"];
  authorIds?: Author["id"][];
  isFeatured?: Post["isFeatured"];
  featuredImageUrl?: Post["featuredImageUrl"];
  featuredImageAlt?: Post["featuredImageAlt"];
}

/// Post-level fields — everything that is the same in every language.
export async function updatePost(
  postId: Post["id"],
  { authorIds, ...data }: UpdatePostInput,
) {
  const post = await prisma.post.update({
    where: { id: postId },
    data: {
      ...data,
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
