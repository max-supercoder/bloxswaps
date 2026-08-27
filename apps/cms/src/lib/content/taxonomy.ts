import { toAuthor, toCategory, toRedirect, toTag } from "@bloxswaps/common";
import type { Author, Category, Redirect, Tag } from "@cms/generated/client";
import { ContentStatus } from "@cms/generated/client";
import { prisma } from "@cms/lib/db";

// Published posts only. These endpoints are public, so a draft must not be visible even as a
// number, and the count has to agree with what the post endpoints return for the same slug.
const PUBLISHED_POSTS = {
  select: { posts: { where: { status: ContentStatus.PUBLISHED } } },
} as const;

// Every locale's translation, so one cached response serves all 21 instead of 21 near-identical ones.
const CATEGORY_INCLUDE = {
  translations: true,
  _count: PUBLISHED_POSTS,
} as const;

const TAG_INCLUDE = { _count: PUBLISHED_POSTS } as const;

export async function listCategories() {
  const categories = await prisma.category.findMany({
    orderBy: { slug: "asc" },
    include: CATEGORY_INCLUDE,
  });

  return categories.map(toCategory);
}

/// Null when nothing matches — every `getX` here leaves the 404 to the route.
export async function getCategoryBySlug(slug: Category["slug"]) {
  const category = await prisma.category.findUnique({
    where: { slug },
    include: CATEGORY_INCLUDE,
  });

  return category && toCategory(category);
}

export async function listTags() {
  const tags = await prisma.tag.findMany({
    orderBy: { name: "asc" },
    include: TAG_INCLUDE,
  });

  return tags.map(toTag);
}

export async function getTagBySlug(slug: Tag["slug"]) {
  const tag = await prisma.tag.findUnique({
    where: { slug },
    include: TAG_INCLUDE,
  });

  return tag && toTag(tag);
}

export async function listAuthors() {
  const authors = await prisma.author.findMany({ orderBy: { name: "asc" } });

  return authors.map(toAuthor);
}

export async function getAuthorBySlug(slug: Author["slug"]) {
  const author = await prisma.author.findUnique({ where: { slug } });

  return author && toAuthor(author);
}

export async function findRedirect(fromPath: Redirect["fromPath"]) {
  const redirect = await prisma.redirect.findUnique({ where: { fromPath } });

  return redirect && toRedirect(redirect);
}
