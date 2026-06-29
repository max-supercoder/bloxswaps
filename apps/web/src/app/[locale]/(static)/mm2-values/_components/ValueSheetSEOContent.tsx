import JsonLd from "@web/src/components/JsonLd";
import { Link } from "@web/src/i18n/navigation";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import ValueSheetFAQAccordion from "./ValueSheetFAQAccordion";
import { buildValueSheetFaqContent } from "./valueSheetFaqContent";

const rarityLink = (slug: string) => (chunks: ReactNode) => (
  <Link
    href={`/mm2-values/${slug}` as never}
    className="font-bold underline text-white"
  >
    {chunks}
  </Link>
);

export default async function ValueSheetSEOContent() {
  const t = await getTranslations("PAGES.VALUE_SHEET.SEO_CONTENT");
  const faqItems = buildValueSheetFaqContent(t);

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.plainParagraphs.join(" "),
      },
    })),
  };

  return (
    <section className="w-full bg-[#0F1219] px-9 sm:px-16 xl:px-56 2xl:px-72 py-16">
      <JsonLd data={faqJsonLd} />

      <div className="mx-auto max-w-7xl font-rubik text-base leading-relaxed space-y-12">
        <div className="space-y-10">
          <div className="space-y-4">
            <h2 className="font-semibold text-white text-2xl">
              {t("PAGE_CONTENT.SECTION_1.HEADING")}
            </h2>
            <p className="text-gray-400">
              {t("PAGE_CONTENT.SECTION_1.PARAGRAPH_1")}
            </p>
            <p className="text-gray-400">
              {t("PAGE_CONTENT.SECTION_1.PARAGRAPH_2")}
            </p>
          </div>

          <div className="space-y-4">
            <h2 className="font-semibold text-white text-2xl">
              {t("PAGE_CONTENT.SECTION_2.HEADING")}
            </h2>
            <p className="text-gray-400">{t("PAGE_CONTENT.SECTION_2.INTRO")}</p>
            <ul className="list-disc list-inside space-y-2 pl-1 text-gray-400">
              <li>
                {t.rich("PAGE_CONTENT.SECTION_2.LIST_ITEMS.1", {
                  unique: rarityLink("unique"),
                })}
              </li>
              <li>
                {t.rich("PAGE_CONTENT.SECTION_2.LIST_ITEMS.2", {
                  ancient: rarityLink("ancient"),
                })}
              </li>
              <li>
                {t.rich("PAGE_CONTENT.SECTION_2.LIST_ITEMS.3", {
                  chroma: rarityLink("chroma"),
                })}
              </li>
              <li>
                {t.rich("PAGE_CONTENT.SECTION_2.LIST_ITEMS.4", {
                  godly: rarityLink("godly"),
                })}
              </li>
              <li>
                {t.rich("PAGE_CONTENT.SECTION_2.LIST_ITEMS.5", {
                  vintage: rarityLink("vintage"),
                })}
              </li>
              <li>
                {t.rich("PAGE_CONTENT.SECTION_2.LIST_ITEMS.6", {
                  legendary: rarityLink("legendary"),
                })}
              </li>
              <li>
                {t.rich("PAGE_CONTENT.SECTION_2.LIST_ITEMS.7", {
                  rare: rarityLink("rare"),
                  uncommon: rarityLink("uncommon"),
                  common: rarityLink("common"),
                })}
              </li>
              <li>
                {t.rich("PAGE_CONTENT.SECTION_2.LIST_ITEMS.8", {
                  pet: rarityLink("pet"),
                })}
              </li>
            </ul>
          </div>

          <div className="space-y-4">
            <h2 className="font-semibold text-white text-2xl">
              {t("PAGE_CONTENT.SECTION_3.HEADING")}
            </h2>
            <p className="text-gray-400">
              {t("PAGE_CONTENT.SECTION_3.PARAGRAPH_1")}
            </p>
            <p className="text-gray-400">
              {t.rich("PAGE_CONTENT.SECTION_3.PARAGRAPH_2", {
                link: (chunks) => (
                  <Link
                    href="/mm2-trade-checker"
                    className="font-bold underline text-accent"
                    target="_blank"
                  >
                    {chunks}
                  </Link>
                ),
              })}
            </p>
          </div>

          <div className="space-y-4">
            <h2 className="font-semibold text-white text-2xl">
              {t("PAGE_CONTENT.SECTION_4.HEADING")}
            </h2>
            <p className="text-gray-400">
              {t("PAGE_CONTENT.SECTION_4.PARAGRAPH_1")}
            </p>
            <p className="text-gray-400">
              {t("PAGE_CONTENT.SECTION_4.PARAGRAPH_2")}
            </p>
            <p className="text-gray-400">
              {t("PAGE_CONTENT.SECTION_4.PARAGRAPH_3")}
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="font-semibold text-white text-2xl">
            {t("FAQ_TITLE")}
          </h2>
          <ValueSheetFAQAccordion items={faqItems} />
        </div>
      </div>
    </section>
  );
}
