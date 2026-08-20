import JsonLd from "@web/src/components/JsonLd";
import { Link } from "@web/src/i18n/navigation";
import { getTranslations } from "next-intl/server";
import TradeCheckerFAQAccordion from "./TradeCheckerFAQAccordion";
import {
  buildTradeCheckerFaqContent,
  faqItemsToPlainText,
} from "./tradeCheckerFaqContent";

export default async function TradeCheckerSEOContent() {
  const t = await getTranslations("PAGES.TRADE_CHECKER.SEO_CONTENT");
  const faqItems = buildTradeCheckerFaqContent(t);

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

      <div className="mx-auto max-w-7xl">
        <div className="font-rubik text-base leading-relaxed space-y-10">
          {/* Section 1: MM2 Value Calculator */}
          <div className="space-y-4">
            <h2 className="font-semibold text-white text-2xl">
              {t("HEADING_1")}
            </h2>
            <p className="text-gray-400">{t("PARAGRAPH_1")}</p>
            <p className="text-gray-400">{t("PARAGRAPH_1B")}</p>
          </div>

          {/* Section 2: How to Use */}
          <div className="space-y-4">
            <h2 className="font-semibold text-white text-2xl">
              {t("HEADING_2")}
            </h2>
            <p className="text-gray-400">{t("PARAGRAPH_2_INTRO")}</p>
            <ol className="list-decimal list-inside space-y-2 text-gray-400">
              <li>{t("PARAGRAPH_2_STEPS.1")}</li>
              <li>{t("PARAGRAPH_2_STEPS.2")}</li>
              <li>{t("PARAGRAPH_2_STEPS.3")}</li>
              <li>{t("PARAGRAPH_2_STEPS.4")}</li>
            </ol>
            <p className="text-gray-400">{t("PARAGRAPH_2_OUTRO")}</p>
          </div>

          {/* Section 3: What is WFL in MM2? */}
          <div className="space-y-4">
            <h2 className="font-semibold text-white text-2xl">
              {t("HEADING_3")}
            </h2>
            <p className="text-gray-400">{t("PARAGRAPH_3")}</p>
            <p className="text-gray-400">{t("PARAGRAPH_3B")}</p>
            <p className="text-gray-400">{t("PARAGRAPH_3C")}</p>
            <p className="text-gray-400">
              {t.rich("PARAGRAPH_3D", {
                valuesLink: (chunks) => (
                  <Link
                    href="/mm2-values"
                    className="text-accent hover:underline"
                  >
                    {chunks}
                  </Link>
                ),
              })}
            </p>
          </div>

          {/* Section 4: FAQs */}
          <div className="space-y-4">
            <h2 className="font-semibold text-white text-2xl">
              {t("FAQ_TITLE")}
            </h2>
            <TradeCheckerFAQAccordion items={faqItems} />
          </div>
        </div>
      </div>
    </section>
  );
}
