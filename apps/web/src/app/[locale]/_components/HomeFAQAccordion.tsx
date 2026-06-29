"use client";

import { Accordion } from "@heroui/react";

interface HomeFAQAccordionProps {
  items: { question: string; answer: string }[];
}

export default function HomeFAQAccordion({ items }: HomeFAQAccordionProps) {
  return (
    <Accordion className="space-y-3 sm:space-y-4" hideSeparator>
      {items.map((item) => (
        <Accordion.Item
          key={item.question}
          className="rounded-lg border border-grey/20 bg-dark-blue-two"
        >
          <Accordion.Heading>
            <Accordion.Trigger
              aria-label={item.question}
              className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6 sm:py-4"
            >
              <p className="text-base font-medium text-white/90 sm:text-lg">
                {item.question}
              </p>
              <Accordion.Indicator className="shrink-0 text-white/40" />
            </Accordion.Trigger>
          </Accordion.Heading>
          <Accordion.Panel>
            <Accordion.Body className="px-4 pb-3 sm:px-6 sm:pb-4">
              <p className="pt-4 text-sm text-zinc-400 sm:text-base">
                {item.answer}
              </p>
            </Accordion.Body>
          </Accordion.Panel>
        </Accordion.Item>
      ))}
    </Accordion>
  );
}
