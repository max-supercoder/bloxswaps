import { Accordion } from "@heroui/react";
import { FAQDisclosure } from "@web/src/components/faq/FAQDisclosure";
import type { ResolvedFaqItem } from "../_utils/types";
import { ContentfulRichText } from "./RichText";

// Anchor for the FAQ heading, so it can be linked from the table of contents
export const FAQ_HEADING_ID = "faq";

interface BlogFAQProps {
  items: ResolvedFaqItem[];
  title: string;
  rtl: boolean;
}

export function BlogFAQ({ items, title, rtl }: BlogFAQProps) {
  return (
    <section
      className="mt-12 border-t border-blueGrey/20 pt-10"
      dir={rtl ? "rtl" : "ltr"}
    >
      <h2
        className="mb-6 scroll-mt-24 text-2xl font-bold text-white md:text-3xl"
        id={FAQ_HEADING_ID}
      >
        {title}
      </h2>
      <Accordion className="space-y-3 sm:space-y-4" hideSeparator>
        {items.map((item) => (
          <FAQDisclosure
            key={item.sys.id}
            answer={<ContentfulRichText json={item.answer.json} />}
            question={item.question}
          />
        ))}
      </Accordion>
    </section>
  );
}
