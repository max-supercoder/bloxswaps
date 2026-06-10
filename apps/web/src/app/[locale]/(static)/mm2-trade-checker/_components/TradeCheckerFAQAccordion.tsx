"use client";

import { Accordion } from "@heroui/react";

import type { TradeCheckerFaqItem } from "./tradeCheckerFaqContent";

const accordionItemClass = "rounded-lg border border-grey/20 bg-dark-blue-two";
const accordionTitleClass =
  "text-base font-medium text-white/90 sm:text-lg md:text-xl";
const accordionContentClass =
  "space-y-3 pt-3 text-sm leading-relaxed text-zinc-300 sm:space-y-4 sm:pt-4 sm:text-base";

type TradeCheckerFAQAccordionProps = {
  items: TradeCheckerFaqItem[];
};

export default function TradeCheckerFAQAccordion({
  items,
}: TradeCheckerFAQAccordionProps) {
  return (
    <Accordion className="space-y-3 sm:space-y-4" hideSeparator>
      {items.map((item) => (
        <Accordion.Item
          key={`trade-checker-faq-${item.question}`}
          id={`trade-checker-faq-${item.question}`}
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
                {item.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </Accordion.Body>
          </Accordion.Panel>
        </Accordion.Item>
      ))}
    </Accordion>
  );
}
