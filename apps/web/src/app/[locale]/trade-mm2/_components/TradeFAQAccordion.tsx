"use client";

import { Accordion } from "@heroui/react";

import type { AnswerBlock, TradeFaqItem } from "./tradeFaqContent";

const accordionItemClass = "rounded-lg border border-grey/20 bg-dark-blue-two";
const accordionTitleClass =
  "text-base font-medium text-white/90 sm:text-lg md:text-xl";
const accordionContentClass =
  "space-y-3 pt-3 text-sm leading-relaxed text-zinc-300 sm:space-y-4 sm:pt-4 sm:text-base";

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
    <Accordion className="space-y-3 sm:space-y-4" hideSeparator>
      {items.map((item) => (
        <Accordion.Item
          key={`trade-faq-${item.question}`}
          id={`trade-faq-${item.question}`}
          className={accordionItemClass}
        >
          <Accordion.Heading>
            <Accordion.Trigger
              aria-label={item.question}
              className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4"
            >
              <p className={accordionTitleClass}>{item.question}</p>
              <Accordion.Indicator className="text-white/40" />
            </Accordion.Trigger>
          </Accordion.Heading>
          <Accordion.Panel>
            <Accordion.Body className="px-4 pb-3 sm:px-6 sm:pb-4">
              <div className={accordionContentClass}>
                {item.blocks.map((block, blockIndex) =>
                  renderBlock(block, blockIndex),
                )}
              </div>
            </Accordion.Body>
          </Accordion.Panel>
        </Accordion.Item>
      ))}
    </Accordion>
  );
}
