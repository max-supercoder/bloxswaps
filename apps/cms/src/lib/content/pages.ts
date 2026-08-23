import { defaultLocale } from "@bloxswaps/common";
import type {
  Faq,
  FaqTranslation,
  Page,
  PageTranslation,
} from "@cms/generated/client";
import { ContentStatus } from "@cms/generated/client";
import { prisma } from "@cms/lib/db";
import { getContentSetting } from "./settings";

const pick = <T extends { locale: string }>(rows: T[], locale: string) =>
  rows.find((row) => row.locale === locale) ??
  rows.find((row) => row.locale === defaultLocale);

type PageWithRelations = Page & {
  translations: PageTranslation[];
  faqs: (Faq & { translations: FaqTranslation[] })[];
};

const toPublicPage = (
  page: PageWithRelations,
  locale: PageTranslation["locale"],
  faqSchema: boolean,
) => {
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
};

/// Null when no published page is registered at that path — the route turns it into a 404.
export async function getPublicPage(
  path: Page["path"],
  locale: PageTranslation["locale"],
) {
  // findFirst, not findUnique: `status` is not part of a unique index, and the filter has to be in
  // the query so a draft can never be returned by accident.
  const [page, faqSchema] = await Promise.all([
    prisma.page.findFirst({
      where: { path, status: ContentStatus.PUBLISHED },
      include: {
        translations: { where: { locale: { in: [locale, defaultLocale] } } },
        faqs: {
          orderBy: { order: "asc" },
          include: {
            translations: {
              where: { locale: { in: [locale, defaultLocale] } },
            },
          },
        },
      },
    }),
    getContentSetting("content.faqSchema"),
  ]);
  if (!page) return null;

  return toPublicPage(page, locale, faqSchema);
}
