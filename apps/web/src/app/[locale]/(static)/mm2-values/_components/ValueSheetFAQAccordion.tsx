"use client";

import { Accordion } from "@heroui/react";

import type { ValueSheetFaqItem } from "./valueSheetFaqContent";

type ValueSheetFAQAccordionProps = {
  items: ValueSheetFaqItem[];
};

export default function ValueSheetFAQAccordion({
  items,
}: ValueSheetFAQAccordionProps) {
  return (
    <Accordion className="space-y-3 sm:space-y-4" hideSeparator>
      {items.map((item) => (
        <Accordion.Item
          key={`value-sheet-faq-${item.question}`}
          id={`value-sheet-faq-${item.question}`}
          className="rounded-lg border border-grey/20 bg-dark-blue-two"
        >
          <Accordion.Heading>
            <Accordion.Trigger
              aria-label={item.question}
              className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4"
            >
              <p className="text-base font-medium text-white/90 sm:text-lg md:text-xl">
                {item.question}
              </p>
              <Accordion.Indicator className="text-white/40" />
            </Accordion.Trigger>
          </Accordion.Heading>
          <Accordion.Panel>
            <Accordion.Body className="px-4 pb-3 sm:px-6 sm:pb-4">
              <div className="space-y-3 pt-3 text-sm leading-relaxed text-zinc-300 sm:space-y-4 sm:pt-4 sm:text-base">
                {item.paragraphs.map((paragraph, idx) => (
                  <p key={item.plainParagraphs[idx]}>{paragraph}</p>
                ))}
                {item.list && (
                  <ul className="list-disc list-inside space-y-2 pl-1">
                    {item.list.map((entry, idx) => (
                      <li key={item.plainList?.[idx] ?? idx}>{entry}</li>
                    ))}
                  </ul>
                )}
              </div>
            </Accordion.Body>
          </Accordion.Panel>
        </Accordion.Item>
      ))}
    </Accordion>
  );
}
