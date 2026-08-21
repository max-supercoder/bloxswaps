import type {
  Author,
  Category,
  Redirect,
  Tag,
} from "../../../generated/client";
import { prisma } from "../db";
import { toAuthor, toCategory, toRedirect, toTag } from "./mappers";

// Categories and tags carry every locale's translation, so one cached response serves all 21
// instead of 21 near-identical ones.
const CATEGORY_INCLUDE = {
  translations: true,
  _count: { select: { posts: true } },
} as const;

const TAG_INCLUDE = { _count: { select: { posts: true } } } as const;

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
