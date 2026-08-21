import type {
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
  categoryId?: Post["categoryId"];
  locale?: PostTranslation["locale"];
}

export async function listPosts({
  page,
  pageSize,
  search,
  status,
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
