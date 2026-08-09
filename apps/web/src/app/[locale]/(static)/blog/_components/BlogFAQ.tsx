import { Accordion } from "@heroui/react";
import { FAQDisclosure } from "@web/src/components/faq/FAQDisclosure";
import type { ReactNode } from "react";
import type { ResolvedFaqItem } from "../_utils/types";
import { ContentfulRichText } from "./RichText";

export const FAQ_HEADING_ID = "blog:faq";

interface BlogFAQProps {
  items: ResolvedFaqItem[];
  title: ReactNode;
  rtl: boolean;
}

export function BlogFAQ({ items, title, rtl }: BlogFAQProps) {
  return (
    <section
      className="relative z-10 mx-auto mt-16 max-w-full border-t border-blueGrey/20 px-4 pt-12 lg:max-w-6xl"
      dir={rtl ? "rtl" : "ltr"}
    >
      <h2
        className="mb-8 scroll-mt-24 text-center text-2xl font-bold text-white lg:text-3xl"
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
