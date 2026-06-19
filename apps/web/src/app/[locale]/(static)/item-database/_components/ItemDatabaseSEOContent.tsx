import JsonLd from "@web/src/components/JsonLd";
import { getTranslations } from "next-intl/server";

const FAQ_KEYS = ["1", "2", "3", "4"] as const;

export default async function ItemDatabaseSEOContent() {
  const t = await getTranslations("PAGES.ITEM_DATABASE.SEO_CONTENT");

  const faqItems = FAQ_KEYS.map((key) => ({
    question: t(`FAQ.${key}.QUESTION`),
    answer: t(`FAQ.${key}.ANSWER`),
  }));

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };

  return (
    <section className="w-full bg-[#0F1219] px-9 py-16 sm:px-16 xl:px-56 2xl:px-72">
      <JsonLd data={faqJsonLd} />

      <div className="mx-auto max-w-7xl space-y-12 font-rubik text-base leading-relaxed">
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold text-white">
            {t("SECTION_1.HEADING")}
          </h2>
          <p className="text-gray-400">{t("SECTION_1.PARAGRAPH_1")}</p>
          <p className="text-gray-400">{t("SECTION_1.PARAGRAPH_2")}</p>
        </div>

        <div className="space-y-4">
          <h2 className="text-2xl font-semibold text-white">
            {t("SECTION_2.HEADING")}
          </h2>
          <p className="text-gray-400">{t("SECTION_2.PARAGRAPH_1")}</p>
        </div>

        <div className="space-y-4">
          <h2 className="text-2xl font-semibold text-white">
            {t("FAQ_TITLE")}
          </h2>
          <div className="space-y-6">
            {faqItems.map((item) => (
              <div key={item.question} className="space-y-2">
                <h3 className="text-lg font-semibold text-white">
                  {item.question}
                </h3>
                <p className="text-gray-400">{item.answer}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
