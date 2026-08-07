import type { Messages } from "@web/src/@types/i18n";
import CmsPageContent from "@web/src/components/cms/CmsPageContent";
import { routing } from "@web/src/i18n/routing";
import type { Locale } from "@web/src/i18n/utils";
import { getPageContent } from "@web/src/lib/api/public-content";
import generateSEO, {
  generateCanonicalUrl,
  generateHreflangAlternates,
} from "@web/src/utils/seo";
import { getMessages, getTranslations } from "next-intl/server";
import FAQPageClient from "./client"; // Renamed import for clarity

// The CMS page whose copy and meta override what this route ships with.
const FAQ_PAGE_PATH = "/faq";

// Helper function to strip HTML tags for plain text answers in schema
const stripHtml = (html: string) => {
  // For server-side, DOMParser is not available directly, so a regex-based approach is more reliable here.
  // This is a simplified version; for complex HTML, a more robust library might be needed.
  return html
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .trim();
};

interface FAQQuestionSchema {
  "@type": "Question";
  name: string;
  acceptedAnswer: {
    "@type": "Answer";
    text: string;
  };
}

const generateFaqSchema = async (locale: Locale) => {
  const t = await getTranslations({ locale, namespace: "PAGES.FAQ.QUESTIONS" });
  const messages = await getMessages({ locale }); // Get all messages for the locale
  const faqMessages = messages.PAGES?.FAQ.QUESTIONS as
    | Record<string, string>
    | undefined; // Access the FAQ namespace

  const mainEntity: FAQQuestionSchema[] = [];

  if (!faqMessages) {
    console.warn(
      `FAQ schema: PAGES.FAQ namespace not found in messages for locale ${locale}.`,
    );
    return null;
  }

  for (let i = 1; ; i++) {
    const questionKey = `Q${i}`;
    const answerKey = `A${i}`;

    if (
      Object.hasOwn(faqMessages, questionKey) &&
      Object.hasOwn(faqMessages, answerKey)
    ) {
      const question = t(
        questionKey as keyof Messages["PAGES"]["FAQ"]["QUESTIONS"],
      );
      const rawAnswer = t.raw(
        answerKey as keyof Messages["PAGES"]["FAQ"]["QUESTIONS"],
      );

      mainEntity.push({
        "@type": "Question",
        name: question,
        acceptedAnswer: {
          "@type": "Answer",
          text: stripHtml(rawAnswer),
        },
      });
    } else {
      // If either key is missing, we assume we've reached the end of defined Q&A pairs
      break;
    }
  }

  if (mainEntity.length === 0) {
    return null;
  }

  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity,
  };
};

export const generateMetadata = async ({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) => {
  const { locale } = await params;
  // Fetch translations for metadata
  const t = await getTranslations({ locale, namespace: "PAGES.FAQ" });
  const canonical = generateCanonicalUrl("/faq", locale, routing.defaultLocale);
  const languages = generateHreflangAlternates(
    "/faq",
    routing.locales,
    routing.defaultLocale,
  );

  // A page registered in the CMS owns its search snippet; the shipped i18n copy is the fallback.
  const cmsPage = await getPageContent(FAQ_PAGE_PATH, locale);

  return generateSEO({
    title: cmsPage?.metaTitle || t("META_TITLE"),
    description: cmsPage?.metaDescription || t("META_DESCRIPTION"),
    alternates: {
      canonical,
      languages,
    },
  });
};

export default async function FAQPageWrapper({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  const faqSchema = await generateFaqSchema(locale);

  return (
    <>
      <FAQPageClient faqSchema={faqSchema} />
      {/* Copy only. This page's questions come from a categorised, searchable i18n set that the
          flat Faq model can't express, so CMS_PAGES marks it `supportsFaqs: false` and the admin
          hides the FAQ editor — two question lists and two FAQPage schemas would be worse. */}
      <CmsPageContent locale={locale} path={FAQ_PAGE_PATH} />
    </>
  );
}
