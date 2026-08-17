import { defaultLocale } from "@bloxswaps/common";
import type {
  Author,
  Banner,
  Category,
  Faq,
  FaqTranslation,
  Page,
  PageTranslation,
  Post,
  PostTranslation,
  Tag,
} from "@bloxswaps/database";

/** The translation columns a card renders — no body, matching `publicCardInclude`. */
type PostCardTranslation = Pick<
  PostTranslation,
  "locale" | "slug" | "title" | "excerpt"
>;

type PostAlternate = Pick<PostTranslation, "locale" | "slug">;

type PostCardWithRelations = Post & {
  authors: Author[];
  category: Category;
  translations: PostCardTranslation[];
};

type PostWithRelations = Post & {
  authors: Author[];
  category: Category;
  tags: Tag[];
  banners: Banner[];
  translations: PostTranslation[];
  alternates: PostAlternate[];
};

type PageWithRelations = Page & {
  translations: PageTranslation[];
  faqs: (Faq & { translations: FaqTranslation[] })[];
};

/** Prefers the requested locale, falling back to the English source. */
const pick = <T extends { locale: string }>(rows: T[], locale: string) =>
  rows.find((row) => row.locale === locale) ??
  rows.find((row) => row.locale === defaultLocale);

/**
 * The fields a card and an article have in common, given the translation already resolved.
 * Editorial columns (status, reviewer, machine-translation flags) are dropped here rather than
 * relying on the response DTO, so they cannot leak even if a DTO drifts.
 */
const cardFields = (
  post: Post & { authors: Author[]; category: Category },
  translation: PostCardTranslation,
) => ({
  id: post.id,
  locale: translation.locale,
  slug: translation.slug,
  title: translation.title,
  excerpt: translation.excerpt,
  featuredImageUrl: post.featuredImageUrl,
  featuredImageAlt: post.featuredImageAlt,
  isFeatured: post.isFeatured,
  publishedAt: post.publishedAt,
  authors: post.authors,
  category: post.category,
});

/** Flattens a post onto one locale for a blog card. Null when it has no copy in that locale. */
export function toPublicPostCard(post: PostCardWithRelations, locale: string) {
  const translation = pick(post.translations, locale);
  if (!translation) return null;

  return cardFields(post, translation);
}

/** As `toPublicPostCard`, plus the article itself and the locales it is published in. */
export function toPublicPost(post: PostWithRelations, locale: string) {
  const translation = pick(post.translations, locale);
  if (!translation) return null;

  return {
    ...cardFields(post, translation),
    body: translation.body,
    metaTitle: translation.metaTitle,
    metaDescription: translation.metaDescription,
    tags: post.tags,
    banners: post.banners,
    alternates: post.alternates,
  };
}

export function toPublicPage(
  page: PageWithRelations,
  locale: string,
  faqSchema: boolean,
) {
  const translation = pick(page.translations, locale);

  return {
    path: page.path,
    locale,
    faqSchema,
    body: translation?.body ?? null,
    metaTitle: translation?.metaTitle ?? null,
    metaDescription: translation?.metaDescription ?? null,
    faqs: page.faqs.flatMap((faq) => {
      const faqTranslation = pick(faq.translations, locale);
      if (!faqTranslation) return [];
      return [
        {
          id: faq.id,
          question: faqTranslation.question,
          answer: faqTranslation.answer,
        },
      ];
    }),
  };
}
