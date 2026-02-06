import TradeFAQAccordion from "./TradeFAQAccordion";
import { TRADE_FAQ_CONTENT, blocksToPlainText } from "./tradeFaqContent";

export default function TradeSEOContent() {
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: TRADE_FAQ_CONTENT.map((item) => ({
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
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      <div className="mx-auto max-w-7xl">
        <div className="font-rubik text-base leading-relaxed space-y-8">
          <div className="space-y-4">
            <h2 className="font-semibold text-white text-2xl">
              Frequently Asked Questions
            </h2>
          </div>

          <TradeFAQAccordion />
        </div>
      </div>
    </section>
  );
}
