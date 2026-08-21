import type {
  Author,
  Category,
  ContentStatus,
  Post,
  PostTranslation,
  Prisma,
} from "../../../generated/client";
import { BYLINE_INCLUDE } from "../content/posts";
import { prisma } from "../db";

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
