import { defaultLocale } from "@bloxswaps/common";
import type {
  Author,
  Category,
  Faq,
  FaqTranslation,
  Page,
  PageTranslation,
  Post,
  PostTranslation,
} from "@bloxswaps/database";

type PostWithRelations = Post & {
  author: Author;
  category: Category;
  translations: PostTranslation[];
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
 * Flattens a post onto one locale for public consumption. Editorial columns
 * (status, reviewer, machine-translation flags) are dropped here rather than
 * relying on the response DTO, so they cannot leak even if a DTO drifts.
 */
export function toPublicPost(post: PostWithRelations, locale: string) {
  const translation = pick(post.translations, locale);
  if (!translation) return null;

  return {
    id: post.id,
    locale: translation.locale,
    slug: translation.slug,
    title: translation.title,
    excerpt: translation.excerpt,
    body: translation.body,
    metaTitle: translation.metaTitle,
    metaDescription: translation.metaDescription,
    featuredImageUrl: post.featuredImageUrl,
    featuredImageAlt: post.featuredImageAlt,
    isFeatured: post.isFeatured,
    publishedAt: post.publishedAt,
    author: post.author,
    category: post.category,
    alternates: post.translations.map((row) => ({
      locale: row.locale,
      slug: row.slug,
    })),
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
