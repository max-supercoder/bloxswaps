import { blogTagPath, locales } from "@bloxswaps/common";
import type { Tag } from "@cms/generated/client";
import { revalidateAll } from "@cms/lib/content/revalidate";
import { prisma } from "@cms/lib/db";

/// Ordered by name because this screen is a list to scan for one tag, not a feed of recent work.
/// The count is what makes a tag safe to delete or not, so it is fetched with the row.
export const listTags = () =>
  prisma.tag.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { posts: true } } },
  });

export type AdminTag = Awaited<ReturnType<typeof listTags>>[number];

/// Every field a tag has beyond its identity. An object rather than four positional arguments,
/// which is where this was heading — `name` and `slug` are both strings and adjacent.
export interface TagInput {
  name: Tag["name"];
  slug: Tag["slug"];
  description: Tag["description"];
  backgroundImageUrl: Tag["backgroundImageUrl"];
}

/**
 * A tag rename can move its page. The slug is one value shared by every language, so a change moves
 * `/blog/tag/<slug>` in all of them at once and each old URL needs its own redirect — the same debt
 * a post slug incurs, just multiplied by the locale list.
 */
export async function updateTag(tagId: Tag["id"], input: TagInput) {
  const { slug } = input;
  const existing = await prisma.tag.findUnique({ where: { id: tagId } });
  if (!existing) throw new Error(`Tag ${tagId} not found`);

  const tag = await prisma.$transaction(async (tx) => {
    if (existing.slug !== slug)
      for (const locale of locales)
        await tx.redirect.upsert({
          where: { fromPath: blogTagPath(locale, existing.slug) },
          create: {
            fromPath: blogTagPath(locale, existing.slug),
            toPath: blogTagPath(locale, slug),
            statusCode: 301,
          },
          update: { toPath: blogTagPath(locale, slug) },
        });

    return tx.tag.update({ where: { id: tagId }, data: input });
  });

  // Every post carrying the tag prints its name, so the blame for a rename is not confined to the
  // tag's own page. Purging the lot is one call; working out which posts changed is a query.
  await revalidateAll();

  return tag;
}

/**
 * Deletes without asking where the posts should go, unlike a category: a post can carry no tags at
 * all, so the relation simply falls away and nothing is left pointing at nothing.
 */
export async function deleteTag(tagId: Tag["id"]) {
  const tag = await prisma.tag.delete({ where: { id: tagId } });
  await revalidateAll();

  return tag;
}

export async function createTag(input: TagInput) {
  const tag = await prisma.tag.create({ data: input });
  // A tag with no posts changes no page yet, but the tag index lists it.
  await revalidateAll();

  return tag;
}
