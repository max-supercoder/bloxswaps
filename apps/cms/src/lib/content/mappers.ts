import type {
  Author,
  Banner,
  Category,
  CategoryTranslation,
  Redirect,
  Tag,
} from "../../../generated/client";

// This app has no serializer stripping columns for it, so every public shape is hand-listed here.
// Adding a column to a model must not silently widen the public contract.

export const toAuthor = (author: Author) => ({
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
export const toCategorySummary = (category: Category) => ({
  id: category.id,
  slug: category.slug,
  game: category.game,
  featuredImageUrl: category.featuredImageUrl,
  iconUrl: category.iconUrl,
});

const toCategoryTranslation = (translation: CategoryTranslation) => ({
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
) => ({
  ...toCategorySummary(category),
  translations: category.translations.map(toCategoryTranslation),
  postCount: category._count.posts,
});

export const toTagSummary = (tag: Tag) => ({
  id: tag.id,
  slug: tag.slug,
  name: tag.name,
});

export const toTag = (tag: Tag & { _count: { posts: number } }) => ({
  ...toTagSummary(tag),
  postCount: tag._count.posts,
});

export const toBanner = (banner: Banner) => ({
  id: banner.id,
  anchorText: banner.anchorText,
  linkUrl: banner.linkUrl,
  imageUrl: banner.imageUrl,
  heading: banner.heading,
  body: banner.body,
});

export const toRedirect = (redirect: Redirect) => ({
  id: redirect.id,
  fromPath: redirect.fromPath,
  toPath: redirect.toPath,
  statusCode: redirect.statusCode,
  createdAt: redirect.createdAt,
});
