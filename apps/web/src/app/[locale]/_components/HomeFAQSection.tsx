import JsonLd from "@web/src/components/JsonLd";
import { getTranslations } from "next-intl/server";
import HomeFAQAccordion from "./HomeFAQAccordion";

const FAQ_KEYS = ["1", "2", "3", "4", "5"] as const;

export default async function HomeFAQSection() {
  const t = await getTranslations("PAGES.HOME_PAGE.HOME_FAQ_SECTION");

  const items = FAQ_KEYS.map((key) => ({
    question: t(`QUESTIONS.Q${key}`),
    answer: t(`QUESTIONS.A${key}`),
  }));

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  return (
    <section className="h-fit w-full px-9 sm:px-16 xl:px-56 2xl:px-72 relative flex flex-col gap-9">
      <JsonLd data={faqSchema} />
      <div className="w-full h-16 md:h-9 relative">
        <div className="w-full absolute inset-0 h-fit flex items-center justify-center max-w-full gap-6 px-1">
          <div className="h-divider w-full shrink bg-linear-to-l from-white/50 via-white/5 to-transparent sm:max-w-full" />
          <h2 className="font-semibold text-2xl lg:text-3xl text-center shrink-0 max-w-[218px] sm:max-w-full">
            {t.rich("HEADING", {
              accent: (chunks) => <span className="text-accent">{chunks}</span>,
            })}
          </h2>
          <div className="h-divider w-full shrink bg-linear-to-r from-accent/50 via-accent/5 to-transparent sm:max-w-full" />
        </div>
      </div>

      <div className="mx-auto w-full max-w-7xl">
        <HomeFAQAccordion items={items} />
      </div>
    </section>
  );
}
