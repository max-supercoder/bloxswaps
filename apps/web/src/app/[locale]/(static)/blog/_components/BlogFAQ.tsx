import { Accordion } from "@heroui/react";
import { FAQDisclosure } from "@web/src/components/faq/FAQDisclosure";
import type { ReactNode } from "react";
import type { ResolvedFaqItem } from "../_utils/types";
import { ContentfulRichText } from "./RichText";

export const FAQ_HEADING_ID = "blog:faq";

interface BlogFAQProps {
  items: (ResolvedFaqItem & { headingId: string })[];
  title: ReactNode;
  rtl: boolean;
}

export function BlogFAQ({ items, title, rtl }: BlogFAQProps) {
  return (
    <section
      className="mt-14 border-t border-separator pt-10"
      dir={rtl ? "rtl" : "ltr"}
    >
      <h2
        className="mb-6 scroll-mt-28 font-semibold text-2xl text-foreground leading-[1.15] tracking-[-0.01em] sm:text-[1.75rem]"
        id={FAQ_HEADING_ID}
      >
        {title}
      </h2>
      <Accordion className="space-y-3 font-normal" hideSeparator>
        {items.map((item) => (
          <FAQDisclosure
            key={item.sys.id}
            answer={<ContentfulRichText json={item.answer.json} />}
            headingId={item.headingId}
            question={item.question}
          />
        ))}
      </Accordion>
    </section>
  );
}
