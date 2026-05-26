import type { ItemDetailsQuantityResponseDto } from "@bloxswaps/dto";
import JsonLd from "@web/src/components/JsonLd";
import { getTranslations } from "next-intl/server";
import ValueSheetFAQAccordion from "../../_components/ValueSheetFAQAccordion";
import { buildItemFaqContent } from "./itemFaqContent";

type Props = {
  item: ItemDetailsQuantityResponseDto;
};

export default async function ItemFaqSection({ item }: Props) {
  const t = await getTranslations("PAGES.VALUE_SHEET.DETAIL_PAGE");
  const faqItems = buildItemFaqContent(t, item);

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems.map((entry) => ({
      "@type": "Question",
      name: entry.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: entry.plainParagraphs.join(" "),
      },
    })),
  };

  return (
    <section className="w-full bg-[#0F1219] px-9 sm:px-16 xl:px-56 2xl:px-72 py-16">
      <JsonLd data={faqJsonLd} />
      <div className="mx-auto max-w-7xl font-rubik space-y-4">
        <h2 className="font-semibold text-white text-2xl">{t("FAQ_TITLE")}</h2>
        <ValueSheetFAQAccordion items={faqItems} />
      </div>
    </section>
  );
}
