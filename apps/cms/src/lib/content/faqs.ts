import {
  type ContentFaq,
  defaultLocale,
  pickByLocale,
} from "@bloxswaps/common";
import type { Faq, FaqTranslation, Prisma } from "@cms/generated/client";

/**
 * The locale asked for, with English behind it — an untranslated entry falls back rather than
 * leaving a hole in the middle of a numbered list.
 *
 * `satisfies` rather than a bare literal so `"asc"` stays a `SortOrder`; widened to `string` it no
 * longer fits the relation's arguments.
 */
export const publicFaqInclude = (locale: FaqTranslation["locale"]) =>
  ({
    orderBy: { order: "asc" },
    include: {
      translations: { where: { locale: { in: [locale, defaultLocale] } } },
    },
  }) satisfies Prisma.Post$faqsArgs;

/// An entry with no copy in either locale drops out rather than rendering an empty accordion row
/// and a FAQPage item with no question.
export const toPublicFaqs = (
  faqs: (Faq & { translations: FaqTranslation[] })[],
  locale: FaqTranslation["locale"],
): ContentFaq[] =>
  faqs.flatMap((faq) => {
    const translation = pickByLocale(faq.translations, locale);
    if (!translation) return [];

    return [
      {
        id: faq.id,
        question: translation.question,
        answer: translation.answer,
      },
    ];
  });
