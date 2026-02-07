import JsonLd from "@web/src/components/JsonLd";
import { getTranslations } from "next-intl/server";
import TradeFAQAccordion from "./TradeFAQAccordion";
import { blocksToPlainText, buildTradeFaqContent } from "./tradeFaqContent";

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
        text: blocksToPlainText(item.blocks),
      },
    })),
  };

  return (
    <section className="w-full bg-[#0F1219] px-9 sm:px-16 xl:px-56 2xl:px-72 py-16">
      <JsonLd data={faqJsonLd} />

      <div className="mx-auto max-w-7xl">
        <div className="font-rubik text-base leading-relaxed space-y-8">
          <div className="space-y-4">
            <h2 className="font-semibold text-white text-2xl">{t("FAQ_TITLE")}</h2>
          </div>

          <TradeFAQAccordion items={faqItems} />
        </div>
      </div>
    </section>
  );
}
