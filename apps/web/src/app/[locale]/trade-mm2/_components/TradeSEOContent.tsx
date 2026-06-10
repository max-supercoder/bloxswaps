import JsonLd from "@web/src/components/JsonLd";
import { Link } from "@web/src/i18n/navigation";
import { getTranslations } from "next-intl/server";
import TradeFAQAccordion from "./TradeFAQAccordion";
import { buildTradeFaqContent, faqItemsToPlainText } from "./tradeFaqContent";

export default async function TradeSEOContent() {
  const t = await getTranslations("PAGES.TRADE.SEO_CONTENT");
  const faqItems = buildTradeFaqContent(t);

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faqItemsToPlainText(item.paragraphs),
      },
    })),
  };

  return (
    <section className="w-full bg-[#0F1219] px-9 sm:px-16 xl:px-56 2xl:px-72 py-16">
      <JsonLd data={faqJsonLd} />

      <div className="mx-auto max-w-7xl font-rubik text-base leading-relaxed space-y-12">
        <div className="space-y-10">
          <div className="space-y-4">
            <h1 className="font-semibold text-white text-2xl">{t("TITLE")}</h1>
            <p className="text-gray-400">
              {t("PAGE_CONTENT.INTRO.PARAGRAPH_1")}
            </p>
            <p className="text-gray-400">
              {t("PAGE_CONTENT.INTRO.PARAGRAPH_2")}
            </p>
            <p className="text-gray-400">
              {t("PAGE_CONTENT.INTRO.PARAGRAPH_3")}
            </p>
          </div>

          <div className="space-y-4">
            <h2 className="font-semibold text-white text-2xl">
              {t("PAGE_CONTENT.SECTION_1.HEADING")}
            </h2>
            <p className="text-gray-400">
              {t("PAGE_CONTENT.SECTION_1.PARAGRAPH_1")}
            </p>
            <ul className="list-disc list-inside space-y-2 pl-1 text-gray-400">
              <li>{t("PAGE_CONTENT.SECTION_1.LIST_ITEMS.1")}</li>
              <li>{t("PAGE_CONTENT.SECTION_1.LIST_ITEMS.2")}</li>
              <li>{t("PAGE_CONTENT.SECTION_1.LIST_ITEMS.3")}</li>
              <li>{t("PAGE_CONTENT.SECTION_1.LIST_ITEMS.4")}</li>
              <li>{t("PAGE_CONTENT.SECTION_1.LIST_ITEMS.5")}</li>
              <li>{t("PAGE_CONTENT.SECTION_1.LIST_ITEMS.6")}</li>
              <li>{t("PAGE_CONTENT.SECTION_1.LIST_ITEMS.7")}</li>
              <li>{t("PAGE_CONTENT.SECTION_1.LIST_ITEMS.8")}</li>
            </ul>
            <p className="text-gray-400">
              {t("PAGE_CONTENT.SECTION_1.PARAGRAPH_2")}
            </p>
          </div>

          <div className="space-y-4">
            <h2 className="font-semibold text-white text-2xl">
              {t("PAGE_CONTENT.SECTION_2.HEADING")}
            </h2>
            <p className="text-gray-400">
              {t("PAGE_CONTENT.SECTION_2.PARAGRAPH_1")}
            </p>
            <ol className="list-decimal list-inside space-y-2 pl-1 text-gray-400">
              <li>{t("PAGE_CONTENT.SECTION_2.STEP_ITEMS.1")}</li>
              <li>{t("PAGE_CONTENT.SECTION_2.STEP_ITEMS.2")}</li>
              <li>{t("PAGE_CONTENT.SECTION_2.STEP_ITEMS.3")}</li>
              <li>{t("PAGE_CONTENT.SECTION_2.STEP_ITEMS.4")}</li>
              <li>{t("PAGE_CONTENT.SECTION_2.STEP_ITEMS.5")}</li>
            </ol>
            <p className="text-gray-400">
              {t("PAGE_CONTENT.SECTION_2.PARAGRAPH_2")}
            </p>
          </div>

          <div className="space-y-4">
            <h2 className="font-semibold text-white text-2xl">
              {t("PAGE_CONTENT.SECTION_3.HEADING")}
            </h2>
            <p className="text-gray-400">
              {t("PAGE_CONTENT.SECTION_3.PARAGRAPH_1")}
            </p>
            <p className="text-gray-400">
              {t("PAGE_CONTENT.SECTION_3.PARAGRAPH_2")}
            </p>
          </div>

          <div className="space-y-4">
            <h2 className="font-semibold text-white text-2xl">
              {t("PAGE_CONTENT.SECTION_4.HEADING")}
            </h2>
            <p className="text-gray-400">
              {t("PAGE_CONTENT.SECTION_4.PARAGRAPH_1")}
            </p>
            <ul className="list-disc list-inside space-y-2 pl-1 text-gray-400">
              <li>{t("PAGE_CONTENT.SECTION_4.LIST_ITEMS.1")}</li>
              <li>{t("PAGE_CONTENT.SECTION_4.LIST_ITEMS.2")}</li>
              <li>{t("PAGE_CONTENT.SECTION_4.LIST_ITEMS.3")}</li>
              <li>{t("PAGE_CONTENT.SECTION_4.LIST_ITEMS.4")}</li>
              <li>{t("PAGE_CONTENT.SECTION_4.LIST_ITEMS.5")}</li>
            </ul>
            <p className="text-gray-400">
              {t("PAGE_CONTENT.SECTION_4.PARAGRAPH_2")}
            </p>
          </div>

          <div className="space-y-4">
            <h2 className="font-semibold text-white text-2xl">
              {t("PAGE_CONTENT.SECTION_5.HEADING")}
            </h2>
            <p className="text-gray-400">{t("PAGE_CONTENT.SECTION_5.INTRO")}</p>
            <p className="text-gray-400">
              {t.rich("PAGE_CONTENT.SECTION_5.PARAGRAPH_1", {
                valuesLink: (chunks) => (
                  <Link
                    href="/mm2-values"
                    className="font-bold underline text-accent"
                    target="_blank"
                  >
                    {chunks}
                  </Link>
                ),
                checkerLink: (chunks) => (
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
            <p className="text-gray-400">
              {t("PAGE_CONTENT.SECTION_5.PARAGRAPH_2")}
            </p>
            <p className="text-gray-400">
              {t("PAGE_CONTENT.SECTION_5.PARAGRAPH_3")}
            </p>
            <p className="text-gray-400">
              {t("PAGE_CONTENT.SECTION_5.PARAGRAPH_4")}
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="font-semibold text-white text-2xl">
            {t("FAQ_TITLE")}
          </h2>
          <TradeFAQAccordion items={faqItems} />
        </div>
      </div>
    </section>
  );
}
