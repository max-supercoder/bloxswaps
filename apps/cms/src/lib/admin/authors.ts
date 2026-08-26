import type { Author, Prisma } from "@cms/generated/client";
import { revalidateAll } from "@cms/lib/content/revalidate";
import { prisma } from "@cms/lib/db";

/**
 * Every author with the number of posts they are credited on.
 *
 * The count is what deletion needs to warn about: unlike a category, an author can be removed
 * without the database objecting — `PostAuthor` simply cascades — so the posts survive with one
 * fewer byline, or none at all.
 */
export async function listAuthors() {
  return prisma.author.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { posts: true } } },
  });
}

export type AdminAuthor = Awaited<ReturnType<typeof listAuthors>>[number];

/// `[{ label, url }]` — the label names the network, so a new platform needs no code change.
export interface SocialLink {
  label: string;
  url: string;
}

export interface AuthorInput {
  name: Author["name"];
  title: Author["title"];
  avatarUrl: Author["avatarUrl"];
  bio: Prisma.InputJsonValue;
  socialLinks: SocialLink[];
}

/**
 * Filtered on the URL alone. A link with no destination is meaningless and worth dropping, but a
 * link with no label is merely unlabelled — and the migrated data has exactly that, so filtering
 * on the label would delete a real URL the moment anyone saved an unrelated field.
 */
const usableLinks = (links: SocialLink[]) =>
  links
    .map((link) => ({ label: link.label.trim(), url: link.url.trim() }))
    .filter((link) => link.url);

/**
 * Prisma reports a taken slug as P2002 with a message naming the invocation and the column. That
 * text reaches the editor verbatim in development and is replaced by a generic string in
 * production, so neither case tells them the one thing they can act on: pick another slug.
 */
const asSlugConflict = (error: unknown, slug: Author["slug"]) => {
  if ((error as { code?: string }).code === "P2002")
    return new Error(`The slug "${slug}" is already taken by another author`);

  return error;
};

export async function createAuthor(slug: Author["slug"], input: AuthorInput) {
  const author = await prisma.author
    .create({
      data: {
        slug,
        ...input,
        socialLinks: usableLinks(input.socialLinks),
      },
    })
    .catch((error: unknown) => {
      throw asSlugConflict(error, slug);
    });

  await revalidateAll();

  return author;
}

/**
 * A slug change is deliberately NOT given a redirect, matching categories. `/blog/author/<slug>`
 * is a live URL, so the old one starts 404ing — the screen says so before saving.
 */
export async function updateAuthor(
  authorId: Author["id"],
  slug: Author["slug"],
  input: AuthorInput,
) {
  const author = await prisma.author
    .update({
      where: { id: authorId },
      data: {
        slug,
        ...input,
        socialLinks: usableLinks(input.socialLinks),
      },
    })
    .catch((error: unknown) => {
      throw asSlugConflict(error, slug);
    });

  // A byline rides along on every post card the author appears on, so there is no narrower purge.
  await revalidateAll();

  return author;
}

/**
 * Removing an author drops their byline from every post they were credited on — `PostAuthor`
 * cascades, so nothing stops this and no post is deleted. A post left with no authors at all
 * still renders; it simply has no byline.
 */
export async function deleteAuthor(authorId: Author["id"]) {
  // The delete returns the row it removed, which is the only chance to read a name that is about
  // to stop existing.
  const author = await prisma.author.delete({ where: { id: authorId } });

  await revalidateAll();

  return author;
}

/// How many of an author's posts would be left with no byline at all if they were removed.
export async function countSoleBylines(authorId: Author["id"]) {
  const credits = await prisma.postAuthor.findMany({
    where: { authorId },
    select: { postId: true },
  });
  if (credits.length === 0) return 0;

  const counts = await prisma.postAuthor.groupBy({
    by: ["postId"],
    where: { postId: { in: credits.map((credit) => credit.postId) } },
    _count: { authorId: true },
  });

  return counts.filter((row) => row._count.authorId === 1).length;
}
