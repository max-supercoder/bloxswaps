import type {
  Author,
  Banner,
  Category,
  CategoryTranslation,
  Redirect,
  Tag,
} from "@bloxswaps/cms-database";
import type {
  ContentAuthor,
  ContentBanner,
  ContentCategory,
  ContentCategorySummary,
  ContentCategoryTranslation,
  ContentRedirect,
  ContentTag,
  ContentTagSummary,
} from "./contract";

// This app has no serializer stripping columns for it, so every public shape is hand-listed here.
// Every mapper is annotated with what it promises, so adding a column to a model cannot silently
// widen the public contract — it fails to compile against ./contract instead.

export const toAuthor = (author: Author): ContentAuthor => ({
  id: author.id,
  slug: author.slug,
  name: author.name,
  title: author.title,
  bio: author.bio,
  avatarUrl: author.avatarUrl,
  socialLinks: author.socialLinks,
});

/// A category as it hangs off a post — no translations, no count, because the post query loads
/// neither. The old API shipped `postCount: 0` here from a transform that had nothing to read;
/// only the admin ever consumed the field, so it is left off rather than reported as zero.
export const toCategorySummary = (
  category: Category,
): ContentCategorySummary => ({
  id: category.id,
  slug: category.slug,
  name: category.name,
  featuredImageUrl: category.featuredImageUrl,
  iconUrl: category.iconUrl,
});

const toCategoryTranslation = (
  translation: CategoryTranslation,
): ContentCategoryTranslation => ({
  locale: translation.locale,
  name: translation.name,
  pageDescription: translation.pageDescription,
  metaTitle: translation.metaTitle,
  metaDescription: translation.metaDescription,
});

/// The full category: every locale's translation, so one cached response serves all 21.
export const toCategory = (
  category: Category & {
    translations: CategoryTranslation[];
    _count: { posts: number };
  },
): ContentCategory => ({
  ...toCategorySummary(category),
  translations: category.translations.map(toCategoryTranslation),
  postCount: category._count.posts,
});

export const toTagSummary = (tag: Tag): ContentTagSummary => ({
  id: tag.id,
  slug: tag.slug,
  name: tag.name,
});

export const toTag = (
  tag: Tag & { _count: { posts: number } },
): ContentTag => ({
  ...toTagSummary(tag),
  postCount: tag._count.posts,
});

export const toBanner = (banner: Banner): ContentBanner => ({
  id: banner.id,
  anchorText: banner.anchorText,
  linkUrl: banner.linkUrl,
  imageUrl: banner.imageUrl,
  heading: banner.heading,
  body: banner.body,
});

export const toRedirect = (redirect: Redirect): ContentRedirect => ({
  id: redirect.id,
  fromPath: redirect.fromPath,
  toPath: redirect.toPath,
  statusCode: redirect.statusCode,
  createdAt: redirect.createdAt,
});
