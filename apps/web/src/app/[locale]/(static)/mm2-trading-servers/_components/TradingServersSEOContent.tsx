import JsonLd from "@web/src/components/JsonLd";
import { Link } from "@web/src/i18n/navigation";
import { getTranslations } from "next-intl/server";
import TradingServersFAQAccordion from "./TradingServersFAQAccordion";
import {
  buildTradingServersFaqContent,
  faqItemsToPlainText,
} from "./tradingServersFaqContent";

export default async function TradingServersSEOContent() {
  const t = await getTranslations("PAGES.TRADING_SERVERS.SEO_CONTENT");
  const faqItems = buildTradingServersFaqContent(t);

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
          {/* Section 1: Intro */}
          <div className="space-y-4">
            <h2 className="font-semibold text-white text-2xl">
              {t("INTRO_HEADING")}
            </h2>
            <p className="text-gray-400">{t("INTRO_PARAGRAPH_1")}</p>
            <p className="text-gray-400">{t("INTRO_PARAGRAPH_2")}</p>
            <p className="text-gray-400">{t("INTRO_PARAGRAPH_3")}</p>
          </div>

          {/* Section 2: What are MM2 trading servers */}
          <div className="space-y-4">
            <h2 className="font-semibold text-white text-2xl">
              {t("HEADING_1")}
            </h2>
            <p className="text-gray-400">{t("PARAGRAPH_1")}</p>
            <p className="text-gray-400">{t("PARAGRAPH_1B")}</p>
            <p className="text-gray-400">{t("PARAGRAPH_1C")}</p>
          </div>

          {/* Section 3: How to join */}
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
            <p className="text-gray-400">{t("PARAGRAPH_2_STEPS.5")}</p>
          </div>

          {/* Section 4: Tips for trading */}
          <div className="space-y-4">
            <h2 className="font-semibold text-white text-2xl">
              {t("HEADING_3")}
            </h2>
            <p className="text-gray-400">{t("TIPS_INTRO")}</p>
            <p className="text-gray-400">
              {t.rich("TIPS_VALUES", {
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
            <p className="text-gray-400">{t("TIPS_DEMAND")}</p>
            <p className="text-gray-400">
              {t.rich("TIPS_CHECKER", {
                checkerLink: (chunks) => (
                  <Link
                    href="/mm2-trade-checker"
                    className="text-accent hover:underline"
                  >
                    {chunks}
                  </Link>
                ),
              })}
            </p>
            <p className="text-gray-400">
              {t.rich("TIPS_SCAMS", {
                tradeLink: (chunks) => (
                  <Link
                    href="/trade-mm2"
                    className="text-accent hover:underline"
                  >
                    {chunks}
                  </Link>
                ),
              })}
            </p>
          </div>

          {/* Section 5: FAQs */}
          <div className="space-y-4">
            <h2 className="font-semibold text-white text-2xl">
              {t("FAQ_TITLE")}
            </h2>
            <TradingServersFAQAccordion items={faqItems} />
          </div>
        </div>
      </div>
    </section>
  );
}
