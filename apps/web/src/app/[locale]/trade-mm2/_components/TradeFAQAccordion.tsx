"use client";

import { Accordion, AccordionItem } from "@heroui/react";

import type { AnswerBlock, TradeFaqItem } from "./tradeFaqContent";

const accordionItemClass =
  "py-3 sm:py-4 px-4 sm:px-6 mb-3 sm:mb-4 bg-dark-blue-two rounded-lg border border-grey/20";
const accordionTitleClass =
  "text-white/90 text-base sm:text-lg md:text-xl font-medium";
const accordionContentClass =
  "space-y-3 sm:space-y-4 text-sm sm:text-base text-zinc-300 leading-relaxed";

const listClassNames = {
  unordered: "list-disc list-inside space-y-2 pl-1",
  ordered: "list-decimal list-inside space-y-2 pl-1",
};

type TradeFAQAccordionProps = {
  items: TradeFaqItem[];
};

const renderBlock = (block: AnswerBlock, index: number) => {
  if (block.type === "paragraph") {
    return <p key={`paragraph-${index}`}>{block.text}</p>;
  }

  const ListTag = block.style === "ordered" ? "ol" : "ul";

  return (
    <ListTag
      key={`list-${index}`}
      className={`${listClassNames[block.style]} text-zinc-300`}
    >
      {block.items.map((item) => (
        <li key={`list-${index}-item-${item}`}>{item}</li>
      ))}
    </ListTag>
  );
};

export default function TradeFAQAccordion({ items }: TradeFAQAccordionProps) {
  return (
    <Accordion className="p-0" showDivider={false} keepContentMounted>
      {items.map((item) => (
        <AccordionItem
          key={`trade-faq-${item.question}`}
          aria-label={item.question}
          className={accordionItemClass}
          title={<p className={accordionTitleClass}>{item.question}</p>}
        >
          <div className={accordionContentClass}>
            {item.blocks.map((block, blockIndex) =>
              renderBlock(block, blockIndex),
            )}
          </div>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
