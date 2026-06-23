import JsonLd from "@web/src/components/JsonLd";
import { getTranslations } from "next-intl/server";
import GiveawayFAQAccordion from "./GiveawayFAQAccordion";
import { buildGiveawayFaqContent } from "./giveawayFaqContent";

export default async function GiveawaySEOContent() {
  const t = await getTranslations("GIVEAWAY.SEO_CONTENT");
  const faqItems = buildGiveawayFaqContent(t);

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
    <section className="w-full bg-primary px-9 sm:px-16 xl:px-56 2xl:px-72 py-16">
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
          </div>

          <div className="space-y-4">
            <h2 className="font-semibold text-white text-2xl">
              {t("PAGE_CONTENT.SECTION_2.HEADING")}
            </h2>
            <p className="text-gray-400">
              {t("PAGE_CONTENT.SECTION_2.PARAGRAPH_1")}
            </p>
          </div>

          <div className="space-y-4">
            <h2 className="font-semibold text-white text-2xl">
              {t("PAGE_CONTENT.SECTION_3.HEADING")}
            </h2>
            <p className="text-gray-400">{t("PAGE_CONTENT.SECTION_3.INTRO")}</p>
            <ol className="list-decimal list-inside space-y-2 pl-1 text-gray-400">
              <li>{t("PAGE_CONTENT.SECTION_3.LIST_ITEMS.1")}</li>
              <li>{t("PAGE_CONTENT.SECTION_3.LIST_ITEMS.2")}</li>
              <li>{t("PAGE_CONTENT.SECTION_3.LIST_ITEMS.3")}</li>
              <li>{t("PAGE_CONTENT.SECTION_3.LIST_ITEMS.4")}</li>
            </ol>
            <p className="text-gray-400">{t("PAGE_CONTENT.SECTION_3.OUTRO")}</p>
          </div>

          <div className="space-y-4">
            <h2 className="font-semibold text-white text-2xl">
              {t("PAGE_CONTENT.SECTION_4.HEADING")}
            </h2>
            <p className="text-gray-400">
              {t("PAGE_CONTENT.SECTION_4.PARAGRAPH_1")}
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="font-semibold text-white text-2xl">
            {t("FAQ_TITLE")}
          </h2>
          <GiveawayFAQAccordion items={faqItems} />
        </div>
      </div>
    </section>
  );
}
