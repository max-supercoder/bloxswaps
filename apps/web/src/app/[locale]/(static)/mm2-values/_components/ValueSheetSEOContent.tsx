import JsonLd from "@web/src/components/JsonLd";
import { getTranslations } from "next-intl/server";
import ValueSheetFAQAccordion from "./ValueSheetFAQAccordion";
import { buildValueSheetFaqContent } from "./valueSheetFaqContent";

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
        text: [...item.plainParagraphs, ...(item.plainList ?? [])].join(" "),
      },
    })),
  };

  return (
    <section className="w-full bg-[#0F1219] px-9 sm:px-16 xl:px-56 2xl:px-72 py-16">
      <JsonLd data={faqJsonLd} />

      <div className="mx-auto max-w-7xl space-y-8 font-rubik text-base leading-relaxed">
        <h2 className="font-semibold text-white text-2xl">{t("TITLE")}</h2>
        <ValueSheetFAQAccordion items={faqItems} />
      </div>
    </section>
  );
}
